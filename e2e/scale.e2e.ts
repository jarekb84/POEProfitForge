import { expect, type Page, test } from "@playwright/test";
import { mockPrices, pasteItem } from "./support";

/**
 * A season's worth of stock: 400 items. Lists render only what is near the
 * viewport (ui/VirtualList), yet a paste still finds, opens and focuses a
 * row that was far off-screen. Asserts row counts, never timings.
 */

const RATES = { "Exalted Orb": 1 / 400, "Chaos Orb": 1 / 20, "Regal Orb": 1 / 100 };
const N = 400;

const ring = (name: string) => `Item Class: Rings
Rarity: Rare
${name}
Gold Ring
--------
Item Level: 82
--------
{ Prefix Modifier "Rotund" (Tier: 2) — Life }
+92(85-99) to maximum Life
`;

/** Straight into the database through the app's own modules (the dev server serves them). */
async function seed(page: Page) {
  await page.evaluate(
    async ({ n, common, unique }) => {
      const schemaModule = "/src/db/schema.ts";
      const parseModule = "/src/domain/item-text/parse.ts";
      const { db } = await import(/* @vite-ignore */ schemaModule);
      const { parseItemText } = await import(/* @vite-ignore */ parseModule);
      const snap = (await db.snapshots.toArray())[0];
      const at = (h: number) => new Date(Date.UTC(2026, 8, 1) + h * 3_600_000).toISOString();
      const money = (amount: number) => ({
        amount,
        currency: "Exalted Orb",
        divine: amount / 400,
        snapshotId: snap.id,
      });
      const shared = parseItemText(common);
      await db.crafts.add({
        id: "c",
        name: "Scale craft",
        links: [],
        desiredMods: [],
        outcomeTiers: [],
        createdAt: at(0),
        updatedAt: at(0),
        archived: false,
      });
      await db.variants.add({
        id: "v",
        craftId: "c",
        name: "Scale variant",
        baseLinks: [],
        standard: [],
        situational: [],
        createdAt: at(0),
        updatedAt: at(0),
        archived: false,
      });
      await db.batches.add({
        id: "b",
        craftId: "c",
        variantId: "v",
        league: snap.league,
        number: 1,
        stage: "done",
        createdAt: at(0),
      });
      await db.items.bulkAdd(
        Array.from({ length: n }, (_, i) => {
          const sold = i % 2 === 1;
          return {
            id: `i${i}`,
            batchId: "b",
            variantId: "v",
            craftId: "c",
            status: sold ? "sold" : "crafted",
            // Unsold lists newest first: item 0, the oldest, sits at the very bottom.
            base: shared,
            result: i === 0 ? parseItemText(unique) : shared,
            basePrice: money(10),
            acquiredAt: at(i),
            applications: [],
            sale: sold ? { price: money(30), soldAt: at(i + 1) } : undefined,
            createdAt: at(i),
            updatedAt: at(i),
          };
        }),
      );
    },
    { n: N, common: ring("Common Loop"), unique: ring("Needle Band") },
  );
}

test("400 items: lists stay virtual, a paste still reaches the bottom row", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await mockPrices(page, RATES);
  await page.goto("/");
  await expect(page.locator("body")).toContainText("400");
  await seed(page);

  await page.goto("/#/inventory/unsold");
  await expect(page.locator("button.tab", { hasText: "Unsold" })).toContainText(String(N / 2));
  await expect(page.locator(".lrow").first()).toBeVisible();
  expect(await page.locator(".lrow").count()).toBeLessThan(60);

  // Down to one row, the page is as long as that row needs, not as the 200 it held before.
  const search = page.locator("input[placeholder^='Search names']");
  await search.fill("Needle Band");
  await expect(page.locator(".lrow")).toHaveCount(1);
  const spare = () =>
    page.evaluate(() => {
      const bottom = (s: string) => document.querySelector(s)?.getBoundingClientRect().bottom ?? 0;
      return bottom(".panel") - bottom(".lrow");
    });
  await expect.poll(spare).toBeLessThan(60);
  await search.fill("");

  // Paste the one at the bottom: it scrolls into view, opens, and takes the cursor to sell it.
  await pasteItem(page, ring("Needle Band"));
  const row = page.locator(".lrow", { hasText: "Needle Band" });
  await expect(row).toBeInViewport();
  await expect(row).toHaveClass(/lrow--open/);
  await expect(row.locator("[data-sale-cell='Exalted Orb']")).toBeFocused();

  // With the price toolbox beside it in a narrow window (these rows are short; real ones run out at laptop widths): every control stays in its row, none under the toolbox.
  await page.setViewportSize({ width: 1060, height: 900 });
  const sticksOut = () =>
    page.locator(".lrow button, .lrow input").evaluateAll(
      (all) =>
        all.filter((e) => {
          const row = e.closest(".lrow") as HTMLElement;
          return e.getBoundingClientRect().right > row.getBoundingClientRect().right;
        }).length,
    );
  await page.getByRole("button", { name: "Prices", exact: true }).click();
  await expect(page.locator(".toolbox")).toBeVisible();
  await expect.poll(sticksOut).toBe(0);
  await page.setViewportSize({ width: 1400, height: 1000 });

  // The summary's item table is virtual too, inside its (virtual) group row.
  await page.goto("/#/summary");
  await page.click("button.tab:has-text('Batch')");
  await page.locator(".lrow__main", { hasText: "Batch #1" }).click();
  await expect(page.locator("tr.items__row").first()).toBeVisible();
  expect(await page.locator("tr.items__row").count()).toBeLessThan(80);

  expect(errors, "no page errors").toEqual([]);
});
