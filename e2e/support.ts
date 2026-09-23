import type { Page } from "@playwright/test";

/**
 * Shared by the e2e tests: prices without the network, and an in-game
 * Ctrl+V. Not a test file (only `*.e2e.ts` are).
 */

/** Stand in for poe.ninja behind the Vite proxy: one league ("Standard"), fixed rates in divines. */
export async function mockPrices(page: Page, rates: Record<string, number> = {}) {
  await page.route("**/proxy/ninja/**", async (route) => {
    const url = route.request().url();
    if (url.includes("index-state")) {
      return route.fulfill({ json: { economyLeagues: [{ name: "Standard", hardcore: false }] } });
    }
    const type = new URL(url).searchParams.get("type");
    const entries = type === "Currency" ? Object.entries(rates) : [];
    return route.fulfill({
      json: {
        lines: entries.map(([name, primaryValue]) => ({ id: name, primaryValue })),
        items: entries.map(([name]) => ({ id: name, name })),
      },
    });
  });
}

/** An in-game Ctrl+V: the app listens for paste on the document, wherever focus is. */
export async function pasteItem(page: Page, text: string) {
  await page.locator("body").click({ position: { x: 700, y: 990 } });
  await page.evaluate((t) => {
    const dt = new DataTransfer();
    dt.setData("text/plain", t);
    (document.activeElement ?? document.body).dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  }, text);
}
