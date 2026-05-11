import { defineConfig } from "vite";

export default defineConfig({
  worker: {
    format: "es",
  },
  optimizeDeps: {
    exclude: ["@playcanvas/splat-transform"],
  },
  build: {
    target: "es2022",
  },
});
