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
before(async () => {
  ({ db, pg, schema } = await testDatabase());
  mocks.set('@markless/server/src/lib/replicate/request', {
    requestReplicatePrediction: (...args) => requestPrediction(...args),
    getReplicatePrediction: async () => { throw new Error('Unexpected prediction lookup'); },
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
