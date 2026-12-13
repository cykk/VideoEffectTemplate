import { task } from '@trigger.dev/sdk/v3'
import { releaseAiJob } from '@markless/server/src/lib/ai/jobs'
import { assembleVideoExtensionJob, prepareAndSubmitVideoExtension } from '@markless/server/src/lib/ai/video-extension-pipeline'

export const prepareVideoExtensionTask = task({
  id: 'video-extension-prepare',
  maxDuration: 300,
  retry: { maxAttempts: 2 },
  run: async ({ jobId }: { jobId: string }) => prepareAndSubmitVideoExtension(jobId),
})

export const assembleVideoExtensionTask = task({
  id: 'video-extension-assemble',
  maxDuration: 900,
  retry: { maxAttempts: 2 },
  run: async ({ jobId }: { jobId: string }) => assembleVideoExtensionJob(jobId),
  onFailure: async ({ payload }: { payload: { jobId: string } }) => {
    await releaseAiJob(payload.jobId, 'extension_assembly_failed')
  },
})
