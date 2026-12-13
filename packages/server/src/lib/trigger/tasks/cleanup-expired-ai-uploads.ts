import { schedules } from '@trigger.dev/sdk/v3'
import { deleteFromR2, listR2Objects } from '@markless/server/src/lib/storage/r2-storage'
import { AI_UPLOAD_PREFIX, AI_UPLOAD_RETENTION_MS } from '@markless/server/src/lib/ai/uploads'
import { MUSIC_VIDEO_UPLOAD_PREFIX, MUSIC_VIDEO_UPLOAD_RETENTION_MS } from '@markless/server/src/lib/ai/music-video-uploads'
import { VIDEO_EXTENSION_UPLOAD_PREFIX, VIDEO_EXTENSION_UPLOAD_RETENTION_MS } from '@markless/server/src/lib/ai/video-extension-uploads'

/** 删除超过保留期的匿名/临时上传图片，兑现「照片 24 小时内自动删除」的隐私承诺。 */
export const cleanupExpiredAiUploadsTask = schedules.task({
  id: 'cleanup-expired-ai-uploads',
  maxDuration: 300,
  cron: { pattern: '17 * * * *', timezone: 'UTC', environments: ['PRODUCTION'] },
  run: async () => {
    const [imageObjects, audioObjects, videoObjects] = await Promise.all([
      listR2Objects(AI_UPLOAD_PREFIX, 2000),
      listR2Objects(MUSIC_VIDEO_UPLOAD_PREFIX, 2000),
      listR2Objects(VIDEO_EXTENSION_UPLOAD_PREFIX, 2000),
    ])
    const objects = [
      ...imageObjects.map((object) => ({ ...object, retentionMs: AI_UPLOAD_RETENTION_MS })),
      ...audioObjects.map((object) => ({ ...object, retentionMs: MUSIC_VIDEO_UPLOAD_RETENTION_MS })),
      ...videoObjects.map((object) => ({ ...object, retentionMs: VIDEO_EXTENSION_UPLOAD_RETENTION_MS })),
    ]
    let deleted = 0
    let failed = 0
    for (const object of objects) {
      if (!object.lastModified || object.lastModified.getTime() > Date.now() - object.retentionMs) continue
      try {
        await deleteFromR2(object.key)
        deleted++
      } catch {
        failed++
      }
    }
    if (failed > 0) throw new Error(`Failed to delete ${failed} expired AI uploads`)
    return { scanned: objects.length, deleted }
  },
})
