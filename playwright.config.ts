import { defineConfig } from "@playwright/test";

// `npm run smoke`: drives the dev server in headless Chromium. Not part of
// `npm run check` — it needs a browser and ~20 s — but it is the only test
// that sees the friction budget (paste anywhere, Enter flows) and the money
// math as the user does. Chromium comes from `npx playwright install chromium`.
const PORT = 5175; // the user's own dev server usually sits on 5173

export default defineConfig({
  testDir: "e2e",
  testMatch: "**/*.e2e.ts",
  timeout: 60_000,
  retries: 0,
  reporter: "list",
  outputDir: "e2e/.results",
  use: {
    baseURL: `http://localhost:${PORT}/`,
    viewport: { width: 1400, height: 1000 },
    permissions: ["clipboard-read", "clipboard-write"],
    screenshot: "only-on-failure",
  },
  webServer: {
    command: `npm run dev -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/`,
    reuseExistingServer: true,
    timeout: 30_000,
  },
});
