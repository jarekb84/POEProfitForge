import { expect, type Page } from "@playwright/test";

/**
 * Shared by the e2e tests: prices without the network, and an in-game
 * Ctrl+V. Not a test file (only `*.e2e.ts` are).
 */

/**
 * Stand in for poe.ninja behind the Vite proxy: one league ("Standard"),
 * fixed rates in divines. `history`, by currency, is its daily price in
 * divines, oldest first and ending today, served as its details' divine pair.
 */
export async function mockPrices(
  page: Page,
  rates: Record<string, number> = {},
  history: Record<string, number[]> = {},
) {
  await page.route("**/proxy/ninja/**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.includes("index-state")) {
      return route.fulfill({ json: { economyLeagues: [{ name: "Standard", hardcore: false }] } });
    }
    if (url.pathname.endsWith("/details")) {
      const days = history[url.searchParams.get("id") ?? ""] ?? [];
      const today = new Date();
      const day = (i: number) =>
        new Date(
          Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - i),
        ).toISOString();
      const pair = days.length
        ? [
            {
              id: "divine",
              rate: days[days.length - 1],
              history: days.map((rate, i) => ({ timestamp: day(days.length - 1 - i), rate })),
            },
          ]
        : [];
      return route.fulfill({ json: { pairs: pair } });
    }
    const type = url.searchParams.get("type");
    const entries = type === "Currency" ? Object.entries(rates) : [];
    return route.fulfill({
      json: {
        lines: entries.map(([name, primaryValue]) => ({ id: name, primaryValue })),
        items: entries.map(([name]) => ({ id: name, name, detailsId: name })),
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

/**
 * A userscript on a page of its site, which is never contacted: `html` is
 * served in its place. `act` clicks what copies; returns the clipboard.
 */
export async function runScript(
  page: Page,
  script: string,
  url: string,
  html: string,
  act: (site: Page) => Promise<unknown>,
): Promise<string> {
  const site = await page.context().newPage();
  await site.route("**/*", (route) =>
    route.fulfill({
      contentType: "text/html; charset=utf-8",
      body: `<!doctype html><body>${html}</body>`,
    }),
  );
  await site.goto(url);
  await site.evaluate(() => navigator.clipboard.writeText(""));
  await site.addScriptTag({ content: script });
  await act(site);
  const copied = await expectCopied(site);
  await site.close();
  return copied;
}

/** The scripts copy when they are done reading: wait for the text itself. */
async function expectCopied(site: Page): Promise<string> {
  const clipboard = () => site.evaluate(() => navigator.clipboard.readText());
  await expect.poll(clipboard).toContain('{"profitForge"');
  return clipboard();
}
