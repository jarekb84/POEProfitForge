import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { mockPrices, pasteItem, runScript } from "./support";

/**
 * Sales off the trade site's Merchant History: the script copies the page as
 * the site draws it, one paste on the inventory records what sold and
 * corrects the times typed in late, and what isn't certain is asked about.
 * The trade site is never opened.
 */

const shot = process.env.SALES_SHOTS;
const history = readFileSync("src/test/fixtures/trade-history.txt", "utf8").replace(
  "Conquerors of Wraeclast",
  "Standard",
);
const script = readFileSync("public/scripts/trade.user.js", "utf8");

/** Rares by name; `sold` is when it was typed in here, for how many divines. */
const ITEMS = [
  { name: "Phoenix Spiral", base: "Amethyst Ring" },
  { name: "Fate Talons", base: "Polished Bracers", sold: ["2026-12-23T09:25:06", 25] },
  { name: "Miracle Caress", base: "Polished Bracers", sold: ["2026-12-23T08:00:00", 10] },
  { name: "Dire Whorl", base: "Sapphire Ring", sold: ["2026-12-21T13:36:45", 1] },
] as const;

async function seed(page: Page) {
  await page.evaluate(async (seeds) => {
    const schemaModule = "/src/db/schema.ts";
    const parseModule = "/src/domain/item-text/parse.ts";
    const { db } = await import(/* @vite-ignore */ schemaModule);
    const { parseItemText } = await import(/* @vite-ignore */ parseModule);
    const snap = (await db.snapshots.toArray())[0];
    const at = new Date(2026, 11, 20).toISOString();
    const row = { createdAt: at, updatedAt: at, archived: false };
    await db.crafts.add({
      ...row,
      id: "c",
      name: "Rares",
      links: [],
      desiredMods: [],
      outcomeTiers: [],
    });
    await db.variants.add({
      ...row,
      id: "v",
      craftId: "c",
      name: "Any",
      baseLinks: [],
      standard: [],
      situational: [],
    });
    await db.batches.add({
      id: "b",
      craftId: "c",
      variantId: "v",
      league: snap.league,
      number: 1,
      stage: "done",
      createdAt: at,
    });
    await db.items.bulkAdd(
      seeds.map((s) => {
        const parsed = parseItemText(
          `Item Class: Rings\nRarity: Rare\n${s.name}\n${s.base}\n--------\nItem Level: 82\n--------\n+92 to maximum Life\n`,
        );
        const sale = "sold" in s && {
          price: {
            amount: s.sold[1],
            currency: "Divine Orb",
            divine: s.sold[1],
            snapshotId: snap.id,
          },
          soldAt: new Date(s.sold[0]).toISOString(),
        };
        return {
          id: s.name,
          batchId: "b",
          variantId: "v",
          craftId: "c",
          status: sale ? "sold" : "crafted",
          base: parsed,
          result: parsed,
          resultCapturedAt: at,
          acquiredAt: at,
          applications: [],
          ...(sale && { sale }),
          createdAt: at,
          updatedAt: at,
        };
      }),
    );
  }, ITEMS);
}

/** Each item's sale: what for, and when, in local time. */
const sales = (page: Page) =>
  page.evaluate(async () => {
    const schemaModule = "/src/db/schema.ts";
    const { db } = await import(/* @vite-ignore */ schemaModule);
    const items = await db.items.toArray();
    return Object.fromEntries(
      items.map((i: { id: string; sale?: { price: { amount: number }; soldAt: string } }) => [
        i.id,
        i.sale && `${i.sale.price.amount} at ${new Date(i.sale.soldAt).toLocaleString("en-US")}`,
      ]),
    );
  });

test("sales copied from the trade site: recorded, corrected, asked about, undone", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await mockPrices(page, { "Exalted Orb": 1 / 400, "Chaos Orb": 1 / 20 });
  await page.goto("/");
  await expect(page.locator("body")).toContainText("400");
  await seed(page);

  const copied = await runScript(
    page,
    script,
    "https://trade.test/trade2/history",
    history,
    (site) => site.getByRole("button", { name: "Copy for Profit Forge" }).click(),
  );
  expect(JSON.parse(copied).sales).toHaveLength(6);
  expect(JSON.parse(copied).sales[0]).toEqual({
    item: "Phoenix Spiral Amethyst Ring",
    price: "65x",
    currency: "Chaos Orb",
    time: "December 23, 2026 at 5:22:41 PM",
    ago: "4 minutes ago",
  });

  await page.goto("/#/inventory");
  const before = await sales(page);
  await expect(page.locator("button.tab", { hasText: "Unsold" })).toContainText("1");
  await page.evaluate((text) => navigator.clipboard.writeText(text), copied);
  await page.getByRole("button", { name: "Import sales" }).click();
  const panel = page.locator(".sales-import");
  await expect(panel).toContainText("1 sale recorded");
  // 65 chaos at 20 to a divine, of an item that cost nothing here; the corrected one isn't counted.
  await expect(panel.locator(".pill--gain")).toHaveText(/\+3\.25\s*profit/);
  await expect(panel).toContainText("1 sale time corrected");
  await expect(panel).toContainText("2 not tracked here");
  expect(await sales(page)).toMatchObject({
    "Phoenix Spiral": "65 at 12/23/2026, 5:22:41 PM",
    "Fate Talons": "25 at 12/23/2026, 3:03:44 AM",
    "Miracle Caress": before["Miracle Caress"],
    "Dire Whorl": before["Dire Whorl"],
  });

  // Typed in 20 hours late, and one at another price: asked, one click each.
  const checks = panel.locator(".sales-import__check");
  await expect(checks).toHaveCount(2);
  if (shot) await page.screenshot({ path: `${shot}/1-import.png` });
  await checks
    .filter({ hasText: "Miracle Caress" })
    .getByRole("button", { name: "Yes", exact: true })
    .click();
  await expect(checks).toHaveCount(1);
  await checks.getByRole("button", { name: "No" }).click();
  await expect(checks).toHaveCount(0);
  expect(await sales(page)).toMatchObject({
    "Miracle Caress": "10 at 12/22/2026, 12:17:40 PM",
    "Dire Whorl": before["Dire Whorl"],
  });

  // The same page again changes nothing.
  await pasteItem(page, copied);
  await expect(panel).toContainText("0 sales recorded");
  await expect(panel).toContainText("3 already right");
  await panel.getByRole("button", { name: "Close" }).click();
  if (shot) {
    await page.locator("button.tab", { hasText: "Sold" }).last().click();
    await page.screenshot({ path: `${shot}/2-sold.png` });
  }

  // From another page it goes the same way, in a few words beside the toolbox's button.
  await page.goto("/#/summary");
  await page.getByRole("button", { name: "Reprice", exact: true }).click();
  await page.evaluate((text) => navigator.clipboard.writeText(text), copied);
  await page.locator(".toolbox").getByRole("button", { name: "Import sales" }).click();
  const note = page.locator(".imported");
  await expect(note).toContainText("0 sales recorded · 1 to check");
  await note.getByRole("link").click();
  await expect(checks).toHaveCount(1);
  await panel.getByRole("button", { name: "Close" }).click();

  // Taken for the same after all, then undone: as it was.
  await pasteItem(page, copied);
  await checks.getByRole("button", { name: "Yes", exact: true }).click();
  await expect(checks).toHaveCount(0);
  expect((await sales(page))["Dire Whorl"]).toBe("10 at 12/21/2026, 12:34:31 PM");
  await panel.getByRole("button", { name: "Undo" }).click();
  await expect(panel).toHaveCount(0);
  await expect.poll(async () => (await sales(page))["Dire Whorl"]).toBe(before["Dire Whorl"]);
  expect(errors, "no page errors").toEqual([]);
});
