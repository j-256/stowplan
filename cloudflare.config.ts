// The Sites preview uses Vite, while wrangler.jsonc owns the separate OpenNext build
// Vite attaches the Sites bindings and development-only values in vite.config.ts
const sitesConfig = {
  worker: {
    name: "stowplan",
    compatibilityDate: "2026-05-22",
    compatibilityFlags: ["nodejs_compat"],
  },
};

export default sitesConfig;
