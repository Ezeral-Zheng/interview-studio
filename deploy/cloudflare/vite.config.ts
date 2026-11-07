import { defineConfig } from "vite";
import { isBuiltin } from "node:module";
import { fileURLToPath } from "node:url";
import { alipaySafeDebug } from "../../build/alipay-safe-debug";
const root = fileURLToPath(new URL("../../", import.meta.url));
export default defineConfig({
  plugins: [alipaySafeDebug()],
  resolve: { alias: { "@": root } },
  build: {
    target: "es2022",
    outDir: root + "outputs/cloudflare-backend",
    emptyOutDir: true,
    minify: false,
    lib: {
      entry: root + "deploy/cloudflare/worker.ts",
      formats: ["es"],
      fileName: () => "worker.js",
    },
    rollupOptions: { external: (id) => isBuiltin(id) },
  },
});
