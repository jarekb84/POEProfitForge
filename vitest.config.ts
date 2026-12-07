import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    setupFiles: ["src/test/setup.ts"],
    // Vitest 5.1 caches transforms on disk by default; here that cache went
    // stale after edits and every file failed with "Vitest failed to find the
    // runner" until it was cleared. The suite runs in ~2 s without it.
    fsModuleCache: false,
  },
});
