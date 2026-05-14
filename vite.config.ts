import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import path from "node:path";
import { fileURLToPath, URL } from "node:url";

const root = fileURLToPath(new URL(".", import.meta.url));
const univerCss = (pkg: string) => path.join(root, "node_modules", pkg, "lib", "index.css");

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "@univerjs/design/lib/index.css": univerCss("@univerjs/design"),
      "@univerjs/ui/lib/index.css": univerCss("@univerjs/ui"),
      "@univerjs/docs-ui/lib/index.css": univerCss("@univerjs/docs-ui"),
      "@univerjs/sheets-ui/lib/index.css": univerCss("@univerjs/sheets-ui"),
      "@univerjs/sheets-formula-ui/lib/index.css": univerCss("@univerjs/sheets-formula-ui"),
      "@univerjs/sheets-numfmt-ui/lib/index.css": univerCss("@univerjs/sheets-numfmt-ui"),
    },
  },
  optimizeDeps: {
    include: [
      "@univerjs/presets",
      "@univerjs/sheets",
      "@univerjs/sheets-ui",
      "@univerjs/ui",
      "@univerjs/design",
      "@univerjs/engine-formula",
      "@univerjs/docs-ui",
      "@univerjs/sheets-formula-ui",
      "@univerjs/sheets-numfmt-ui",
    ],
  },
});
