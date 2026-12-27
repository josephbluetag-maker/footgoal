// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// Never set ssr.external or resolve.external: the Worker has no runtime module resolution, so
// the build fails. Never add compression (compressPublicAssets, vite-plugin-compression):
// hosting already compresses at the edge.
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { ICON_PNG_BASE64 } from "./scripts/icon-data.mjs";

// Emit real PNG app icons at build time (see scripts/icon-data.mjs) and
// serve them in dev, so the installed-app icon is the FOOTGOAL logo.
const footgoalIcons = {
  name: "footgoal-icons",
  generateBundle() {
    for (const [fileName, b64] of Object.entries(ICON_PNG_BASE64)) {
      this.emitFile({ type: "asset", fileName, source: Buffer.from(b64, "base64") });
    }
  },
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const name = (req.url || "").split("?")[0].replace(/^\//, "");
      const b64 = ICON_PNG_BASE64[name];
      if (!b64) return next();
      res.setHeader("Content-Type", "image/png");
      res.end(Buffer.from(b64, "base64"));
    });
  },
};


export default defineConfig({
  vite: { plugins: [footgoalIcons] },
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
});
