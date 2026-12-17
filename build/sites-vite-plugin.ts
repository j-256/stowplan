import { access, cp, mkdir, rm } from "node:fs/promises";
import { basename, resolve } from "node:path";
import type { Plugin } from "vite";

async function exists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return false;
    }
    throw error;
  }
}

// Packages Sites metadata and migrations after Vite finishes compiling
export function sites(): Plugin {
  let root = process.cwd();

  return {
    name: "sites",
    apply: "build",
    configResolved(config) {
      root = config.root;
    },
    buildApp: {
      order: "post",
      async handler() {
        // Vinext needs both trees in dist before it assembles the standalone output
        const worker = resolve(root, ".cloudflare/output/v1/workers/default");
        for (const [source, target] of [["bundle", "server"], ["assets", "client"]] as const) {
          await cp(resolve(worker, source), resolve(root, "dist", target), {
            recursive: true,
          });
        }
      },
    },
    async closeBundle() {
      const outputDirectory = resolve(root, "dist", ".openai");
      const hostingConfig = resolve(root, ".openai", "hosting.json");
      const drizzleSource = resolve(root, "drizzle");

      await rm(outputDirectory, { recursive: true, force: true });
      await mkdir(outputDirectory, { recursive: true });

      if (await exists(hostingConfig)) {
        await cp(hostingConfig, resolve(outputDirectory, "hosting.json"));
      }
      if (await exists(drizzleSource)) {
        await cp(drizzleSource, resolve(outputDirectory, "drizzle"), {
          filter: (source) => basename(source) !== ".DS_Store",
          recursive: true,
        });
      }
    },
  };
}
