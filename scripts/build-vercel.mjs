import { build } from "vite";
import react from "@vitejs/plugin-react";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { deploymentRoutes } from "../deploy/vercel/routes.mjs";
const root = fileURLToPath(new URL("../", import.meta.url));
const config = deploymentRoutes(
  process.env.INTERVIEW_API_ORIGIN,
  process.env.INTERVIEW_ORIGIN_SECRET,
);
await build({
  configFile: false,
  root: root + "deploy/vercel",
  publicDir: root + "public",
  plugins: [react()],
  resolve: { alias: { "@": root } },
  build: {
    outDir: root + ".vercel/output/static",
    emptyOutDir: true,
    sourcemap: false,
  },
});
await mkdir(root + ".vercel/output", { recursive: true });
// Server routing configuration contains an origin credential. It never belongs in static assets or Git.
await writeFile(root + ".vercel/output/config.json", JSON.stringify(config));
