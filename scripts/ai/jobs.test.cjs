const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { testDatabase, mocks } = require('../payments/support.cjs');

process.env.REPLICATE_ENABLED = 'true';
process.env.REPLICATE_API_TOKEN = 'test-token';
process.env.REPLICATE_WEBHOOK_SECRET = 'test-secret';
process.env.AI_FEATURES = JSON.stringify({
  image: { version: 'a'.repeat(64), credits: 25 },
  raindance: { version: 'b'.repeat(64), credits: 20, kind: 'image_pair', imageFields: ['image', 'image_2'], params: { aspect_ratio: '9:16' } },
  'image-to-video': {
    version: 'c'.repeat(64),
    credits: 50,
    kind: 'image_single',
    promptField: 'prompt',
    imageFields: ['image'],
    defaultVariant: 'wan-video/wan-2.5-i2v',
    variants: {
      'wan-video/wan-2.5-i2v': { version: 'c'.repeat(64), credits: 50, params: { duration: 5 } },
    },
  },
  'music-video': {
    version: 'd'.repeat(64),
    credits: 15,
    kind: 'audio_single',
    audioField: 'audio',
    promptField: 'prompt',
    optionFields: { aspectRatio: 'aspect_ratio' },
  },
  'video-extend': {
    kind: 'video_single',
    videoField: 'video',
    promptField: 'prompt',
    defaultVariant: 'bytedance/seedance-2.0',
    optionFields: { extensionSeconds: 'duration', resolution: 'resolution', aspectRatio: 'aspect_ratio' },
    variants: {
      'bytedance/seedance-2.0': {
        name: 'Seedance 2.0',
        version: 'e'.repeat(64),
        credits: 35,
        extension: {
          sourceMaxDurationSeconds: 30,
          sourceMaxBytes: 100000000,
          maxOutputBytes: 500000000,
          inputMode: 'source_video',
          outputMode: 'continuation',
          options: [
            { seconds: 4, credits: 35, resolutions: ['720p'], aspectRatios: ['16:9'] },
            { seconds: 8, credits: 65, resolutions: ['720p', '1080p'], aspectRatios: ['16:9', '9:16'] },
          ],
        },
      },
    },
  },
});
process.env.BETTER_AUTH_SECRET = 'test-auth-secret-for-upload-tokens';
process.env.NEXT_PUBLIC_APP_URL = 'https://api.example.com';

let db, pg, schema, jobs, uploads, musicVideoUploads;
const storedObjects = new Set();
let requestPrediction = async () => ({ id: 'pred-123', status: 'starting' });
const creem = {
  reverse: async () => ({ id: 'txn-reverse' }),
  account: async () => ({ name: 'generation', status: 'active' }),
  balance: async () => 100,
};
before(async () => {
  ({ db, pg, schema } = await testDatabase());
  mocks.set('@markless/server/src/lib/replicate/request', {
    requestReplicatePrediction: (...args) => requestPrediction(...args),
    getReplicatePrediction: async () => { throw new Error('Unexpected prediction lookup'); },
  });
  mocks.set('@markless/server/src/lib/payments/creem/credits', {
    debitAccount: async () => { throw new Error('Unexpected Creem debit'); },
    reverseTransaction: (...args) => creem.reverse(...args),
    getCreditAccount: (...args) => creem.account(...args),
    getCreditAccountBalance: (...args) => creem.balance(...args),
  });
  mocks.set('@markless/server/src/lib/ai/output', {
    persistAiOutput: async (_userId, _jobId, output, expectedType) =>
      expectedType === 'video' ? { kind: 'invalid' } : { kind: 'json', value: output },
  });
  mocks.set('@markless/server/src/lib/storage/r2-storage', {
    uploadToR2: async (_buffer, key) => { storedObjects.add(key); return key; },
    headR2Object: async key => { if (!storedObjects.has(key)) throw new Error('missing'); return {}; },
    getPresignedUrl: async key => `https://r2.example.com/${key}?signed=1`,
  });
  jobs = require('../../packages/server/src/lib/ai/jobs.ts');
  uploads = require('../../packages/server/src/lib/ai/uploads.ts');
  musicVideoUploads = require('../../packages/server/src/lib/ai/music-video-uploads.ts');
});
after(async () => { await pg?.close(); });
beforeEach(async () => {
  requestPrediction = async () => ({ id: 'pred-123', status: 'starting' });
  await pg.exec('TRUNCATE users CASCADE;');
  await db.insert(schema.users).values({ id: 'user', email: 'ai@example.com' });
  await db.insert(schema.userCredits).values({ userId: 'user', purchasedCredits: 100, totalBalance: 100 });
});

async function account() {
  return (await db.select().from(schema.userCredits))[0];
}

test('same request reserves once and records one debit', async () => {
  const first = await jobs.reserveAiJob('user', 'request-123456', 'image', { prompt: 'A house' });
  const second = await jobs.reserveAiJob('user', 'request-123456', 'image', { prompt: 'A house' });
  assert.equal(first.created, true);
  assert.equal(second.created, false);
  assert.equal(second.job.id, first.job.id);
  assert.equal((await account()).totalBalance, 75);
  assert.equal((await db.select().from(schema.creditTransactions)).length, 1);
});

test('failure releases a reservation once', async () => {
  const { job } = await jobs.reserveAiJob('user', 'request-123456', 'image', { prompt: 'A house' });
  await jobs.releaseAiJob(job.id, 'failed');
  await jobs.releaseAiJob(job.id, 'failed');
  assert.equal((await account()).totalBalance, 100);
  assert.equal((await db.select().from(schema.creditTransactions)).length, 2);
});

test('duplicate success and mismatched prediction do not change the balance', async () => {
  const { job } = await jobs.reserveAiJob('user', 'request-123456', 'image', { prompt: 'A house' });
  const prediction = { id: 'pred-123', status: 'succeeded', output: { result: 'ready' } };
  await jobs.completeAiJob(job.id, prediction);
  await jobs.completeAiJob(job.id, prediction);
  assert.equal((await account()).totalBalance, 75);
  assert.equal((await db.select().from(schema.creditTransactions)).length, 1);
  const stored = await jobs.getAiJob('user', job.id);
  assert.equal(stored.status, 'succeeded');
  assert.equal(stored.predictionId, 'pred-123');
  assert.equal(await jobs.getAiJob('another-user', job.id), null);
});

test('wrong prediction cannot complete or release a bound job', async () => {
  const { job } = await jobs.reserveAiJob('user', 'request-123456', 'image', { prompt: 'A house' });
  await db.update(schema.aiJobs).set({ predictionId: 'pred-123' });
  await assert.rejects(jobs.completeAiJob(job.id, { id: 'pred-other', status: 'failed' }), /mismatch/);
  assert.equal((await account()).totalBalance, 75);
  assert.equal((await jobs.getAiJob('user', job.id)).status, 'reserved');
});

test('definitive Replicate rejection releases credits', async () => {
  requestPrediction = async () => { throw Object.assign(new Error('Rejected'), { status: 422 }); };
  await assert.rejects(jobs.submitAiJob('user', 'request-123456', 'image', 'A house'), /unavailable/);
  assert.equal((await account()).totalBalance, 100);
  assert.equal((await db.select().from(schema.aiJobs))[0].status, 'failed');
});

test('ambiguous submission keeps one reservation and accepts a late callback', async () => {
  requestPrediction = async () => { throw new Error('Connection reset'); };
  await assert.rejects(jobs.submitAiJob('user', 'request-123456', 'image', 'A house'), /pending/);
  const unknown = (await db.select().from(schema.aiJobs))[0];
  assert.equal(unknown.status, 'unknown');
  assert.equal((await account()).totalBalance, 75);
  await jobs.submitAiJob('user', 'request-123456', 'image', 'A house');
  assert.equal((await db.select().from(schema.aiJobs)).length, 1);
  await jobs.completeAiJob(unknown.id, { id: 'pred-late', status: 'succeeded', output: 'ok' });
  assert.equal((await jobs.getAiJob('user', unknown.id)).status, 'succeeded');
  assert.equal((await account()).totalBalance, 75);
});

test('stale reservation is surfaced for review without releasing credits', async () => {
  const { job } = await jobs.reserveAiJob('user', 'request-123456', 'image', { prompt: 'A house' });
  const { eq } = require('drizzle-orm');
  await db.update(schema.aiJobs).set({ updatedAt: new Date(Date.now() - 11 * 60000) })
    .where(eq(schema.aiJobs.id, job.id));
  const result = await jobs.reconcileAiJobs();
  assert.equal(result.unresolved, 1);
  assert.equal((await jobs.getAiJob('user', job.id)).status, 'unknown');
  assert.equal((await account()).totalBalance, 75);
});

test('manual no-prediction decision requires age and records admin evidence', async () => {
  const { job } = await jobs.reserveAiJob('user', 'request-123456', 'image', { prompt: 'A house' });
  const review = { adminId: 'admin-1', evidence: 'Replicate dashboard has no matching prediction.' };
  await assert.rejects(jobs.releaseAiJob(job.id, 'manual_no_prediction', review), /eligible/);
  const { eq } = require('drizzle-orm');
  await db.update(schema.aiJobs).set({ createdAt: new Date(Date.now() - 11 * 60000) })
    .where(eq(schema.aiJobs.id, job.id));
  await jobs.releaseAiJob(job.id, 'manual_no_prediction', review);
  assert.equal((await account()).totalBalance, 100);
  const transactions = await db.select().from(schema.creditTransactions);
  assert.equal(transactions[1].metadata.review.adminId, review.adminId);
  assert.equal(transactions[1].metadata.review.evidence, review.evidence);
  await assert.rejects(jobs.releaseAiJob(job.id, 'manual_no_prediction', review), /settled/);
});

test('disabling new AI jobs does not stop review of existing reservations', async () => {
  const { job } = await jobs.reserveAiJob('user', 'request-123456', 'image', { prompt: 'A house' });
  const { eq } = require('drizzle-orm');
  await db.update(schema.aiJobs).set({ updatedAt: new Date(Date.now() - 11 * 60000) })
    .where(eq(schema.aiJobs.id, job.id));
  process.env.REPLICATE_ENABLED = 'false';
  try {
    const result = await jobs.reconcileAiJobs();
    assert.equal(result.unresolved, 1);
    assert.equal((await jobs.getAiJob('user', job.id)).status, 'unknown');
  } finally {
    process.env.REPLICATE_ENABLED = 'true';
  }
});

const jpeg = () => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(32, 1)]);
const wav = (seconds = 1) => {
  const dataLength = 44_100 * 2 * seconds;
  const buffer = Buffer.alloc(44 + dataLength);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataLength, 4);
  buffer.write('WAVEfmt ', 8);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(44_100, 24);
  buffer.writeUInt32LE(88_200, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataLength, 40);
  return buffer;
};

test('upload tokens are signed, typed and expire', async () => {
  assert.equal(await uploads.storeAiUpload(Buffer.from('not an image at all')), null);
  const stored = await uploads.storeAiUpload(jpeg());
  assert.ok(uploads.resolveAiUploadKey(stored.token)?.startsWith('private/ai-uploads/'));
  const [id, exp, signature] = stored.token.split('.');
  assert.equal(uploads.resolveAiUploadKey(`${id}.${exp}.${signature[0] === 'A' ? 'B' : 'A'}${signature.slice(1)}`), null);
  assert.equal(uploads.resolveAiUploadKey(`${id}.${(Date.now() - 1000).toString(36)}.${signature}`), null);
  assert.equal(uploads.resolveAiUploadKey('../../etc/passwd'), null);
});

test('image pair job reserves once and sends presigned images with the fixed prompt', async () => {
  const [first, second] = [await uploads.storeAiUpload(jpeg()), await uploads.storeAiUpload(jpeg())];
  let sent;
  requestPrediction = async body => { sent = body; return { id: 'pred-rd', status: 'starting' }; };
  const images = [first.token, second.token];
  const job = await jobs.submitAiJob('user', 'raindance-req-1', 'raindance', { images });
  const again = await jobs.submitAiJob('user', 'raindance-req-1', 'raindance', { images });
  assert.equal(again.id, job.id);
  assert.equal((await account()).totalBalance, 80);
  assert.equal(sent.version, 'b'.repeat(64));
  assert.equal(sent.input.aspect_ratio, '9:16');
  assert.match(sent.input.image, /^https:\/\/r2\.example\.com\/private\/ai-uploads\//);
  assert.match(sent.input.image_2, /signed=1$/);
  assert.ok(sent.input.prompt.length > 20);
});

test('music video upload tokens are signed and submitted as private audio URLs', async () => {
  assert.equal(await musicVideoUploads.storeMusicVideoAudio(Buffer.from('not audio')), null);
  assert.deepEqual(await musicVideoUploads.storeMusicVideoAudio(wav(61)), { error: 'too_long' });
  const upload = await musicVideoUploads.storeMusicVideoAudio(wav());
  assert.ok(musicVideoUploads.resolveMusicVideoAudioKey(upload.token)?.startsWith('private/ai-audio-uploads/'));
  const [id, expiresAt, signature] = upload.token.split('.');
  assert.equal(musicVideoUploads.resolveMusicVideoAudioKey(`${id}.${expiresAt}.A${signature.slice(1)}`), null);

  let sent;
  requestPrediction = async body => { sent = body; return { id: 'pred-music', status: 'starting' }; };
  const job = await jobs.submitAiJob('user', 'music-video-req-1', 'music-video', {
    audio: upload.token,
    prompt: 'Cinematic desert at golden hour',
    options: { aspectRatio: '16:9' },
  });

  assert.equal(job.featureKey, 'music-video');
  assert.equal(sent.version, 'd'.repeat(64));
  assert.equal(sent.input.prompt, 'Cinematic desert at golden hour');
  assert.equal(sent.input.aspect_ratio, '16:9');
  assert.match(sent.input.audio, /^https:\/\/r2\.example\.com\/private\/ai-audio-uploads\//);
  await jobs.completeAiJob(job.id, { id: 'pred-music', status: 'succeeded', output: 'not-a-video' });
  assert.equal((await jobs.getAiJob('user', job.id)).status, 'failed');
  assert.equal((await account()).totalBalance, 100);
});

test('video extension variants expose model-specific options and charge by requested extension duration', async () => {
  const { listVideoExtensionModels } = require('../../packages/server/src/lib/ai/features.ts');
  const [model] = listVideoExtensionModels();
  assert.equal(model.slug, 'bytedance/seedance-2.0');
  assert.deepEqual(model.options.map(option => option.seconds), [4, 8]);
  assert.equal(model.sourceMaxDurationSeconds, 30);

  await jobs.reserveAiJob('user', 'extend-short-123', 'video-extend', {
    videoKey: 'private/ai-video-extension-uploads/source.mp4',
    variantSlug: model.slug,
    options: { extensionSeconds: 4, resolution: '720p', aspectRatio: '16:9' },
  });
  assert.equal((await account()).totalBalance, 65);
  await jobs.reserveAiJob('user', 'extend-long-1234', 'video-extend', {
    videoKey: 'private/ai-video-extension-uploads/source-2.mp4',
    variantSlug: model.slug,
    options: { extensionSeconds: 8, resolution: '1080p', aspectRatio: '9:16' },
  });
  assert.equal((await account()).totalBalance, 0);
});

test('image pair job rejects bad or duplicated uploads without charging', async () => {
  const one = await uploads.storeAiUpload(jpeg());
  await assert.rejects(jobs.submitAiJob('user', 'raindance-req-2', 'raindance', { images: [one.token, one.token] }), /invalid/);
  await assert.rejects(jobs.submitAiJob('user', 'raindance-req-2', 'raindance', { images: [one.token] }), /invalid/);
  await assert.rejects(jobs.submitAiJob('user', 'raindance-req-2', 'raindance', { prompt: 'text only' }), /invalid/);
  assert.equal((await account()).totalBalance, 100);
});

test('image single job sends prompt, presigned image, and merged options', async () => {
  const one = await uploads.storeAiUpload(jpeg());
  let sent;
  requestPrediction = async body => { sent = body; return { id: 'pred-i2v', status: 'starting' }; };
  const job = await jobs.submitAiJob('user', 'i2v-request-1', 'image-to-video', {
    prompt: 'A cat walking in the rain',
    images: [one.token],
    variantSlug: 'wan-video/wan-2.5-i2v',
    options: { duration: 10, aspect_ratio: '16:9' },
  });
  assert.equal(job.featureKey, 'image-to-video');
  assert.equal((await account()).totalBalance, 50);
  assert.equal(sent.version, 'c'.repeat(64));
  assert.equal(sent.input.prompt, 'A cat walking in the rain');
  assert.equal(sent.input.duration, 10);
  assert.equal(sent.input.aspect_ratio, '16:9');
  assert.match(sent.input.image, /^https:\/\/r2\.example\.com\/private\/ai-uploads\//);
});

test('image single job rejects missing prompt or image without charging', async () => {
  const one = await uploads.storeAiUpload(jpeg());
  await assert.rejects(
    jobs.submitAiJob('user', 'i2v-req-2', 'image-to-video', { images: [one.token], variantSlug: 'wan-video/wan-2.5-i2v' }),
    /invalid/,
  );
  await assert.rejects(
    jobs.submitAiJob('user', 'i2v-req-2', 'image-to-video', { prompt: 'only text', variantSlug: 'wan-video/wan-2.5-i2v' }),
    /invalid/,
  );
  assert.equal((await account()).totalBalance, 100);
});

// ── Creem 退款状态机 ──
async function creemFailedJob() {
  const { eq } = require('drizzle-orm');
  await db.update(schema.users).set({ creemCreditAccountId: 'acct-1' }).where(eq(schema.users.id, 'user'));
  await db.update(schema.userCredits).set({ purchasedCredits: 75, totalBalance: 75, totalSpent: 25 });
  const [job] = await db.insert(schema.aiJobs).values({
    id: 'creem-job-0001', userId: 'user', requestKey: 'creem-request-1', featureKey: 'image', modelVersion: 'a'.repeat(64),
    status: 'submitting', credits: 25, creditBreakdown: { subscription: 0, bonus: 0, purchased: 25 },
    input: { prompt: 'A house' }, creemDebitId: 'txn-debit-1',
  }).returning();
  return job;
}

async function clearRefundLease(id) {
  const { eq } = require('drizzle-orm');
  await db.update(schema.aiJobs).set({ refundClaimedAt: null }).where(eq(schema.aiJobs.id, id));
}

test('Creem refund failure keeps the job failed and retries without losing the reservation state', async () => {
  const job = await creemFailedJob();
  let reverseCalls = 0;
  creem.reverse = async () => { reverseCalls++; throw new Error('Creem credits API POST failed: 503 unavailable'); };
  try {
    const failed = await jobs.releaseAiJob(job.id, 'replicate_invalid_input', undefined, '422 invalid');
    assert.equal(failed.status, 'failed');
    assert.equal(failed.refundStatus, 'pending');
    assert.equal(failed.refundAttempts, 1);
    assert.equal(failed.errorDetail, '422 invalid');
    assert.equal((await account()).totalBalance, 75);

    creem.reverse = async () => { reverseCalls++; return { id: 'txn-reverse' }; };
    await clearRefundLease(job.id);
    const settled = await jobs.settleCreemRefund(job.id);
    assert.equal(settled.refundStatus, 'done');
    assert.equal(settled.refundAttempts, 2);
    assert.equal((await account()).totalBalance, 100);
    assert.equal(reverseCalls, 2);
    await clearRefundLease(job.id);
    await jobs.settleCreemRefund(job.id);
    assert.equal(reverseCalls, 2);
    const release = (await db.select().from(schema.creditTransactions)).filter(row => row.idempotencyKey === 'ai:release:' + job.id);
    assert.equal(release.length, 1);
  } finally {
    creem.reverse = async () => ({ id: 'txn-reverse' });
  }
});

test('Creem reverse is never repeated once it succeeded, even if the local mirror fails first', async () => {
  const job = await creemFailedJob();
  let reverseCalls = 0;
  let walletOnline = false;
  creem.reverse = async () => { reverseCalls++; return { id: 'txn-reverse' }; };
  creem.balance = async () => { if (!walletOnline) throw new Error('wallet timeout'); return 100; };
  try {
    const pending = await jobs.releaseAiJob(job.id, 'replicate_rejected');
    assert.equal(pending.refundStatus, 'pending');
    assert.ok(pending.creemReversedAt);
    assert.equal(reverseCalls, 1);
    assert.equal((await account()).totalBalance, 75);

    walletOnline = true;
    await clearRefundLease(job.id);
    const settled = await jobs.settleCreemRefund(job.id);
    assert.equal(settled.refundStatus, 'done');
    assert.equal(reverseCalls, 1);
    assert.equal((await account()).totalBalance, 100);
  } finally {
    creem.reverse = async () => ({ id: 'txn-reverse' });
    creem.balance = async () => 100;
  }
});

test('Creem refund marks the job for manual action after the retry limit and admin retry resets it', async () => {
  const job = await creemFailedJob();
  creem.reverse = async () => { throw new Error('Creem down'); };
  try {
    await jobs.releaseAiJob(job.id, 'replicate_rejected');
    let latest;
    for (let attempt = 2; attempt <= 8; attempt++) {
      await clearRefundLease(job.id);
      latest = await jobs.settleCreemRefund(job.id);
    }
    assert.equal(latest.refundStatus, 'failed');
    assert.equal(latest.refundAttempts, 8);
    assert.equal((await jobs.getAiJobsWithRefundIssues()).length, 1);

    creem.reverse = async () => ({ id: 'txn-reverse' });
    const retried = await jobs.retryCreemRefund(job.id);
    assert.equal(retried.refundStatus, 'done');
    assert.equal((await account()).totalBalance, 100);
    assert.equal(await jobs.retryCreemRefund(job.id), null);
  } finally {
    creem.reverse = async () => ({ id: 'txn-reverse' });
  }
});

test('pending Creem refunds are swept by reconciliation and public jobs hide diagnostics', async () => {
  const job = await creemFailedJob();
  creem.reverse = async () => { throw new Error('Creem down'); };
  try { await jobs.releaseAiJob(job.id, 'replicate_rejected', undefined, '422 detail'); }
  finally { creem.reverse = async () => ({ id: 'txn-reverse' }); }
  const { eq } = require('drizzle-orm');
  await db.update(schema.aiJobs).set({ refundClaimedAt: new Date(Date.now() - 10 * 60000) })
    .where(eq(schema.aiJobs.id, job.id));
  const result = await jobs.reconcileAiJobs();
  assert.equal(result.refunds.settled, 1);
  assert.equal((await account()).totalBalance, 100);
  const publicJob = jobs.toPublicAiJob(await jobs.getAiJob('user', job.id));
  assert.equal(publicJob.refundStatus, 'done');
  assert.equal('errorDetail' in publicJob, false);
  assert.equal('refundError' in publicJob, false);
});

test('Replicate errors are classified and redacted', () => {
  const { summarizeReplicateError } = require('../../packages/server/src/lib/replicate/errors.ts');
  const body = JSON.stringify({
    title: 'Input validation failed',
    detail: 'video: https://r2.example.com/private/a.mp4?X-Amz-Signature=abc is not valid',
    invalid_fields: [{ field: 'input.aspect_ratio', description: 'secret=zzz', type: 'enum' }],
  });
  const summary = summarizeReplicateError(Object.assign(new Error('x'), { status: 422, body }));
  assert.equal(summary.code, 'replicate_invalid_input');
  assert.equal(summary.definitive, true);
  assert.ok(!summary.errorDetail.includes('r2.example.com'));
  assert.ok(!summary.errorDetail.includes('Signature'));
  assert.match(summary.errorDetail, /aspect_ratio\(enum\)/);
  assert.equal(summarizeReplicateError(Object.assign(new Error('x'), { status: 401 })).severity, 'platform');
  assert.equal(summarizeReplicateError(Object.assign(new Error('x'), { status: 402 })).code, 'replicate_billing');
  assert.equal(summarizeReplicateError(Object.assign(new Error('x'), { status: 404 })).code, 'replicate_model_missing');
  const network = summarizeReplicateError(Object.assign(new Error('fetch failed'), { name: 'TimeoutError' }));
  assert.equal(network.code, 'replicate_unreachable');
  assert.equal(network.definitive, false);
  assert.equal(summarizeReplicateError(Object.assign(new Error('x'), { status: 503 })).definitive, false);
});

test('video extension jobs are capped per user and finished jobs free a slot', async () => {
  const { eq } = require('drizzle-orm');
  const options = { extensionSeconds: 4, resolution: '720p', aspectRatio: '16:9' };
  const submit = key => jobs.reserveAiJob('user', key, 'video-extend', {
    videoKey: 'private/ai-video-extension-uploads/source.mp4', variantSlug: 'bytedance/seedance-2.0', options,
  });
  const ids = ['cap-job-0000001', 'cap-job-0000002', 'cap-job-0000003'];
  for (const [index, id] of ids.entries()) {
    await db.insert(schema.aiJobs).values({
      id, userId: 'user', requestKey: 'cap-request-' + index + '-000', featureKey: 'video-extend',
      modelVersion: 'e'.repeat(64), status: index === 0 ? 'processing' : 'assembling', credits: 35,
      creditBreakdown: { subscription: 0, bonus: 0, purchased: 35 }, input: { variantSlug: 'bytedance/seedance-2.0', options },
    });
  }
  const preflight = await jobs.preflightVideoExtensionCredits('user', 'bytedance/seedance-2.0', options);
  assert.equal(preflight.activeLimitReached, true);
  await assert.rejects(submit('cap-new-request-1'), /too_many_active/);
  assert.equal((await account()).totalBalance, 100);

  // unknown 状态（待人工核对）与已结束任务都不占名额
  await db.update(schema.aiJobs).set({ status: 'unknown' }).where(eq(schema.aiJobs.id, ids[0]));
  const created = await submit('cap-new-request-2');
  assert.equal(created.created, true);
  await assert.rejects(submit('cap-new-request-3'), /too_many_active/);
  await db.update(schema.aiJobs).set({ status: 'succeeded' }).where(eq(schema.aiJobs.id, ids[1]));
  assert.equal((await submit('cap-new-request-3')).created, true);
  // 同一个 requestKey 重试返回已有任务，不受上限影响
  assert.equal((await submit('cap-new-request-3')).created, false);
});
