import { expect, type Page, test } from "@playwright/test";
import { mockPrices } from "./support";

/**
 * The summary's two planning views over seeded data, relative to now:
 * the second look counts what just happened on its tab and opens on the last
 * day; the restock list counts a week of materials by window,
 * reads a price history at the week's low, and opens the exchange from a row.
 */

const GREATER = "Greater Exalted Orb";
const REGAL = "Perfect Regal Orb";
const RATES = { "Exalted Orb": 1 / 400, "Chaos Orb": 1 / 20, [GREATER]: 0.01, [REGAL]: 0.05 };
// Up and down through the week, today at its low: a dip worth stocking.
const HISTORY = { [GREATER]: [0.011, 0.0115, 0.0108, 0.012, 0.0112, 0.0114, 0.0116, 0.01] };

const RING = `Item Class: Rings
Rarity: Rare
Doom Loop
Gold Ring
--------
Item Level: 82
--------
{ Prefix Modifier "Rotund" (Tier: 2) — Life }
+92(85-99) to maximum Life
`;

async function seed(page: Page) {
  await page.evaluate(
    async ({ ring, greater, regal }) => {
      const schemaModule = "/src/db/schema.ts";
      const parseModule = "/src/domain/item-text/parse.ts";
      const { db } = await import(/* @vite-ignore */ schemaModule);
      const { parseItemText } = await import(/* @vite-ignore */ parseModule);
      const snap = (await db.snapshots.toArray())[0];
      const now = Date.now();
      const ago = (hours: number) => new Date(now - hours * 3_600_000).toISOString();
      const parsed = parseItemText(ring);
      const money = (ex: number) => ({
        amount: ex,
        currency: "Exalted Orb",
        divine: ex / 400,
        snapshotId: snap.id,
      });
      await db.crafts.add({
        id: "c",
        name: "Rings",
        links: [],
        desiredMods: [],
        outcomeTiers: [],
        createdAt: ago(300),
        updatedAt: ago(300),
        archived: false,
      });
      await db.variants.add({
        id: "v",
        craftId: "c",
        name: "Life",
        baseLinks: [],
        standard: [],
        situational: [],
        createdAt: ago(300),
        updatedAt: ago(300),
        archived: false,
      });
      // Batch 1 two hours ago, batch 2 two days ago: 20 Greater Exalted each, a Regal on one.
      for (const [b, hours] of [
        ["b1", 2],
        ["b2", 50],
        ["b3", 80],
      ] as const) {
        await db.batches.add({
          id: b,
          craftId: "c",
          variantId: "v",
          league: snap.league,
          number: { b1: 2, b2: 1, b3: 0 }[b],
          stage: "done",
          createdAt: ago(hours + 1),
        });
      }
      let n = 0;
      const item = (batchId: string, o: Record<string, unknown>) => ({
        id: `i${n++}`,
        batchId,
        variantId: "v",
        craftId: "c",
        status: "crafted",
        base: parsed,
        result: parsed,
        basePrice: money(10),
        applications: [],
        createdAt: ago(200),
        updatedAt: ago(0),
        ...o,
      });
      const apply = (currency: string, qty: number, hours: number) => ({
        id: `a${n++}`,
        currency,
        qty,
        divineEach: currency === greater ? 0.01 : 0.05,
        snapshotId: snap.id,
        appliedAt: ago(hours),
      });
      await db.items.bulkAdd([
        // Sold 20 minutes after listing, 15 minutes ago: quick, and within the hour.
        item("b1", {
          status: "sold",
          acquiredAt: ago(3),
          resultCapturedAt: ago(0.6),
          applications: [apply(greater, 10, 2), apply(regal, 1, 2)],
          sale: { price: money(30), soldAt: ago(0.25) },
        }),
        item("b1", {
          acquiredAt: ago(3),
          resultCapturedAt: ago(2),
          applications: [apply(greater, 10, 2)],
        }),
        // Two days ago, quick too: one "older" behind the last day.
        item("b2", {
          status: "sold",
          acquiredAt: ago(52),
          resultCapturedAt: ago(49),
          applications: [apply(greater, 20, 50)],
          sale: { price: money(30), soldAt: ago(48.5) },
        }),
        // Sold out over an evening, at a good price: what makes the craft worth another batch.
        ...[79, 78].map((hours) =>
          item("b3", {
            status: "sold",
            acquiredAt: ago(80),
            resultCapturedAt: ago(hours),
            sale: { price: money(410), soldAt: ago(hours - 5) },
          }),
        ),
        // Listed four days ago, still for sale: stale.
        item("b2", { acquiredAt: ago(100), resultCapturedAt: ago(96) }),
      ]);
    },
    { ring: RING, greater: GREATER, regal: REGAL },
  );
}

test("the summary: what just happened worth a second look, and what to restock", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await mockPrices(page, RATES, HISTORY);
  await page.goto("/");
  await expect(page.locator("body")).toContainText("400");
  await seed(page);
  await page.goto("/#/summary");

  // Its views are a click apart; the second look's tab counts what is new: a quick sale.
  const view = (name: string) => page.locator(".page-title button.tab", { hasText: name });
  await expect(view("Second look").locator(".tab__count")).toHaveText("1");

  // Craft next: a whole batch sold, so it speaks; two sales of +400 ex over the rest's losses.
  const next = page.locator(".craftnext__item");
  await expect(next).toHaveCount(1);
  await expect(next).toContainText(/ready\s*Rings · Life/);
  await expect(next).toContainText("one sale made 63% of that");

  // Returns: 4 of 6 sold, and what an item makes over all of them: 640 ex ÷ 6.
  await page.getByRole("link", { name: "Returns" }).click();
  // Overall: the same figure for everything, and any of them over time.
  const overall = page.locator(".overall__figure", { hasText: "An item" });
  await expect(overall).toContainText("0.27");
  await overall.click();
  await expect(overall).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".profit-chart path").first()).toBeVisible();
  const row = page.locator(".lrow__main", { hasText: "Rings · Life" });
  await expect(row).toContainText("4/6");
  await expect(row).toContainText("0.27");
  await expect(row).toContainText("ready");
  await row.click();
  await expect(page.locator(".lrow__detail")).toContainText("2 for sale");

  // Opened: the last day first, the older one a click away.
  await view("Second look").click();
  await expect(page).toHaveURL(/#\/summary\/review$/);
  const reviewRows = page.locator("tr.items__row");
  await expect(reviewRows).toHaveCount(1);
  await expect(reviewRows.first()).toContainText("m ago");
  await page.getByRole("button", { name: "Show 1 older" }).click();
  await expect(reviewRows).toHaveCount(2);
  await page.getByRole("button", { name: "Stale", exact: false }).first().click();
  await expect(reviewRows).toHaveCount(1);

  // Restock: a week of use by window, the dip read from the history.
  await view("Restock").click();
  const greater = page.locator("tr.restock__row", { hasText: GREATER });
  await expect(greater.locator("td.r").nth(0)).toHaveText("20");
  await expect(greater.locator("td.r").nth(1)).toHaveText("40");
  await expect(greater.locator("td.r").nth(2)).toHaveText("40");
  await expect(greater).toContainText("week's low");
  // Two batches of 20 over two days: a day is 20; three of them at the low.
  await expect(greater.locator("td.r").last()).toContainText("60");
  await expect(page.locator("tr.restock__row", { hasText: REGAL })).toBeVisible();

  // By batch: a heading per batch, the newest first.
  await page.locator("button.tab", { hasText: "By batch" }).click();
  await expect(page.locator("tr.restock__group").first()).toContainText("Batch #2");

  // A row opens the exchange.
  await greater.first().click();
  await expect(page.locator(".xdrawer")).toBeVisible();

  expect(errors, "no page errors").toEqual([]);
});
