import { defineConfig } from "vite";

// base "./" makes the build work from any folder or sub-path on a static host.
export default defineConfig({
  base: "./",
  build: { outDir: "dist", sourcemap: false },
});
