import { fileURLToPath, URL } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  server: {
    // Dev-only stand-in for the Cloudflare Worker proxy (see worker/). The app
    // talks to `/proxy/ninja/...` in both cases; only the host differs.
    proxy: {
      "/proxy/ninja": {
        target: "https://poe.ninja",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/proxy\/ninja/, ""),
        headers: { "User-Agent": "POEProfitForge/dev" },
      },
    },
  },
  build: {
    target: "es2022",
  },
});
