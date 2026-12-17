import vinext from "vinext";
import { defineConfig, loadEnv } from "vite";
import hostingConfig from "./.openai/hosting.json";
import { sites } from "./build/sites-vite-plugin";

const SITE_CREATOR_PLACEHOLDER_DATABASE_ID =
  "00000000-0000-4000-8000-000000000000";
const DEFAULT_LOCAL_IDENTITY_DIGEST_KEY =
  "stowplan-local-identity-digest-key-not-for-production";

const { d1, r2 } = hostingConfig;

// macOS Seatbelt blocks FSEvents, so Codex previews need polling for HMR
const isCodexSeatbeltSandbox = process.env.CODEX_SANDBOX === "seatbelt";

export default defineConfig(async ({ command, mode }) => {
  const fileEnv = loadEnv(mode, process.cwd(), "");

  // Keep Wrangler and Miniflare state project-local. These are non-secret tool
  // settings; application environment belongs in ignored `.env*` files
  process.env.WRANGLER_WRITE_LOGS ??= "false";
  process.env.WRANGLER_LOG_PATH ??= ".wrangler/logs";
  process.env.MINIFLARE_REGISTRY_PATH ??= ".wrangler/registry";

  // Wrangler snapshots its log path while the Cloudflare plugin is imported
  const { cloudflare } = await import("@cloudflare/vite-plugin");

  return {
    server: {
      host: "127.0.0.1",
      allowedHosts: ["terminal.local"],
      ...(isCodexSeatbeltSandbox
        ? { watch: { useFsEvents: false, usePolling: true } }
        : {}),
    },
    plugins: [
      vinext(),
      sites(),
      cloudflare({
        viteEnvironment: { name: "rsc", childEnvironments: ["ssr"] },
        inspectorPort: false,
        // tsconfig uses the pinned Workers types for both Sites and OpenNext
        types: { generate: false },
        config: (config) => ({
          ...config,
          worker: {
            ...config.worker,
            entrypoint: "./worker/index.ts",
            env: {
              ...config.worker.env,
              ...(d1
                ? {
                    [d1]: {
                      type: "d1" as const,
                      name: "site-creator-d1",
                      id: SITE_CREATOR_PLACEHOLDER_DATABASE_ID,
                    },
                  }
                : {}),
              ...(r2
                ? { [r2]: { type: "r2" as const, name: "site-creator-r2" } }
                : {}),
              ...(command === "serve"
                ? {
                    AUTH_DEV_ENABLED: {
                      type: "text" as const,
                      value: process.env.AUTH_DEV_ENABLED ?? fileEnv.AUTH_DEV_ENABLED ?? "true",
                    },
                    AUTH_IDENTITY_DIGEST_KEY: {
                      type: "text" as const,
                      value:
                        process.env.AUTH_IDENTITY_DIGEST_KEY ??
                        fileEnv.AUTH_IDENTITY_DIGEST_KEY ??
                        DEFAULT_LOCAL_IDENTITY_DIGEST_KEY,
                    },
                  }
                : {}),
            },
          },
        }),
      }),
    ],
  };
});
