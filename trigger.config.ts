import { defineConfig } from "@trigger.dev/sdk/v3";
import { ffmpeg } from "@trigger.dev/build/extensions/core";

export default defineConfig({
  project: process.env.TRIGGER_PROJECT_REF,
  runtime: "node-24",
  maxDuration: 300,
  build: {
    extensions: [ffmpeg()],
  },
  dirs: ["./packages/server/src/lib/trigger"],
});
