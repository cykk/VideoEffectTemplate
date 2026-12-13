# Trigger.dev local development

Trigger.dev runs background work for AI jobs, temporary upload cleanup,
subscription credit grants, and optional Waffo payment processing. Scheduled
tasks are configured for the production environment. Run tasks manually from
the Trigger.dev dashboard during local development.

## Active tasks

| Task | Purpose | Schedule |
| --- | --- | --- |
| `reconcile-ai-jobs` | Reconcile Replicate jobs when callbacks are delayed or missing | Every 5 minutes, UTC |
| `cleanup-expired-ai-uploads` | Remove expired image, audio, and video uploads from R2 | Hourly at minute 17, UTC |
| `process-yearly-subscription-grants` | Grant recurring credits for yearly subscriptions | Hourly at minute 7, UTC |
| `billing-process-waffo-payments` | Process and reconcile Waffo payment operations | Every 2 minutes, UTC |
| `video-extension-prepare` | Validate and submit a video extension job | On demand |
| `video-extension-assemble` | Assemble the generated extension with the source clip | On demand |
| `billing-process-waffo-inbox` | Process queued Waffo webhook events | On demand |

The Waffo tasks remain gated by their feature settings. The extension tasks run
only when submitted by the video extension workflow.

## Local setup

1. Set `TRIGGER_PROJECT_REF` and a development `TRIGGER_SECRET_KEY` in the API
   environment used by `.env.api.local`.
2. Start the API with `pnpm run dev:api`.
3. Start the Trigger.dev development worker with `pnpm run dev:trigger`.
4. Use the Trigger.dev dashboard to manually run a scheduled task when needed.

The Trigger.dev configuration is in `trigger.config.ts`. Task implementations
live in `packages/server/src/lib/trigger/tasks/`. They call the server services
directly and use the API runtime's database and R2 configuration.
