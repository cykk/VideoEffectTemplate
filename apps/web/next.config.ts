import type { NextConfig } from "next";
import path from "node:path";
import { fileURLToPath } from "node:url";

const appDir = path.dirname(fileURLToPath(import.meta.url));
const monorepoRoot = path.join(appDir, "../..");
const nextDistDir = process.env.NEXT_DIST_DIR?.trim() || ".next";

const moduleSearchPaths = [
  path.join(appDir, "node_modules"),
  path.join(monorepoRoot, "node_modules"),
  "node_modules",
];

const nextConfig: NextConfig = {
  distDir: nextDistDir,
  outputFileTracingRoot: monorepoRoot,
  transpilePackages: ["@markless/shared"],
  webpack: (config) => {
    config.resolve.modules = [
      ...moduleSearchPaths,
      ...(config.resolve.modules ?? []),
    ];
    config.resolveLoader.modules = [
      ...moduleSearchPaths,
      ...(config.resolveLoader.modules ?? []),
    ];
    return config;
  },
  devIndicators: {
    position: "bottom-right",
  },
  turbopack: {},
  allowedDevOrigins: [
    "web.marklessdev.online",
    "api.marklessdev.online",
    "localhost:3000",
    "localhost:3001",
  ],
  images: {
    unoptimized: process.env.NODE_ENV === "development" || process.env.CF_WORKERS === "1",
    remotePatterns: [
      { protocol: "https", hostname: "cdn.markless.dev" },
      { protocol: "https", hostname: "assets.mp3totext.io" },
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
      { protocol: "https", hostname: "avatars.githubusercontent.com" },
    ],
  },
};

export default nextConfig;
