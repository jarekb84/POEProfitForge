import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { mockPrices, pasteItem, runScript } from "./support";

/**
 * Pricing a batch by weights: a weighted link gives a build its weights; the
 * pricing step opens one item after another, in the batch's order or best first; one price read off the market
 * suggests this item's price and the next one like it; results copied from
 * the trade page are read the same way. The trade site is never opened.
 */

const shot = process.env.PRICING_SHOTS;
const link = readFileSync("src/test/fixtures/weighted-link.txt", "utf8").trim();
const row = readFileSync("src/test/fixtures/trade-row.txt", "utf8");
const script = readFileSync("public/scripts/trade.user.js", "utf8");

const gloves = (name: string, lines: string[]) => `Item Class: Gloves
Rarity: Rare
${name}
Polished Bracers
--------
Evasion Rating: 170
--------
Item Level: 81
--------
${lines.join("\n")}`;

// 105 a level, 4.8 a point of attack speed: 258, 253.2 and 153.
const ITEMS = [
  gloves("Low Grip", ["+1 to Level of all Projectile Skills", "10% increased Attack Speed"]),
  gloves("Near Grip", ["+2 to Level of all Projectile Skills", "9% increased Attack Speed"]),
  gloves("Best Grip", ["+2 to Level of all Projectile Skills", "10% increased Attack Speed"]),
];

/** What the check asks for beside the sum, each has: the levels and the speed. */
const listing = (name: string, sum: number, div: number) => `socket
${name}
Grand Bracers
Gloves
Item Level: 81
Requires: Level 70, 87 Dex
+${sum >= 250 ? 2 : 1} to Level of all Projectile Skills
10% increased Attack Speed
Sum: ${sum}
~b/o ${div} divine
Asking Price:
${div}×divineDivine Orb
Fee:  46,134
someone#1234 listed 2 hours ago
`;

async function seed(page: Page) {
  await page.evaluate(async (texts) => {
    const schemaModule = "/src/db/schema.ts";
    const parseModule = "/src/domain/item-text/parse.ts";
    const { db } = await import(/* @vite-ignore */ schemaModule);
    const { parseItemText } = await import(/* @vite-ignore */ parseModule);
    const snap = (await db.snapshots.toArray())[0];
    const at = new Date().toISOString();
    const row = { createdAt: at, updatedAt: at, archived: false };
    await db.crafts.add({
      ...row,
      id: "c",
      name: "Gloves",
      links: [],
      desiredMods: [],
      outcomeTiers: [],
      builds: [{ id: "ice", name: "Ice Shot" }],
    });
    await db.variants.add({
      ...row,
      id: "v",
      craftId: "c",
      name: "Rares",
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
      stage: "crafting",
      createdAt: at,
    });
    await db.items.bulkAdd(
      texts.map((t: string, i: number) => ({
        id: `i${i}`,
        batchId: "b",
        variantId: "v",
        craftId: "c",
        status: "crafted",
        base: parseItemText(t),
        result: parseItemText(t),
        resultCapturedAt: at,
        acquiredAt: at,
        applications: [],
        createdAt: at,
        updatedAt: at,
      })),
    );
  }, ITEMS);
}

test("weights from a link; the pricing step suggests, reuses a reading, and reads a copied page", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await mockPrices(page, { "Exalted Orb": 1 / 400, "Chaos Orb": 1 / 50 });
  await page.goto("/");
  await expect(page.locator("body")).toContainText("400");
  await seed(page);

  // The build's weights come out of the link: nothing is typed.
  await page.goto("/#/craft/c/builds");
  await page.getByRole("button", { name: "Weights" }).click();
  await page.locator("input[placeholder^='Paste a trade search']").fill(link);
  await page.keyboard.press("Enter");
  const weights = page.locator(".weights");
  await expect(weights).toContainText("# to Level of all Projectile Skills");
  // The character's own evasion is off; the item's category is on.
  const condition = (name: RegExp) => weights.getByRole("button", { name });
  await expect(condition(/^evasion 150/)).toHaveAttribute("aria-pressed", "false");
  await expect(condition(/^gloves/)).toHaveAttribute("aria-pressed", "true");
  if (shot) await page.screenshot({ path: `${shot}/1-weights.png`, fullPage: true });

  await page.goto("/#/batch/b");
  await page.getByRole("button", { name: "Start pricing" }).click();
  const rows = page.locator(".lrow");
  // The order they were added in, as in crafting; best first is a click, and stays.
  await expect(rows).toHaveText([/Low Grip/, /Near Grip/, /Best Grip/]);
  await page.getByRole("button", { name: "Best first" }).click();
  await expect(rows).toHaveText([/Best Grip/, /Near Grip/, /Low Grip/]);
  await rows
    .first()
    .locator(".lrow__main")
    .click({ position: { x: 60, y: 12 } });
  // Open, the focus on its check: nothing to suggest yet.
  const open = page.locator(".lrow--open");
  await expect(open).toContainText("Best Grip");
  const check = open.getByRole("link", { name: "Check 250+" });
  await expect(check).toBeFocused();
  await expect(check).toHaveAttribute(
    "href",
    /^https:\/\/www\.pathofexile\.com\/trade2\/search\/poe2\/Standard\/H4sI/,
  );

  // Anything else on the clipboard is no results page; copied results are, one button from a suggestion.
  await page.evaluate(() => navigator.clipboard.writeText("something else"));
  await open.getByRole("button", { name: "Paste results" }).click();
  await expect(page.locator(".toast--error")).toContainText("No trade results");
  const results = (total: number, seen: Array<[sum: number, div: number]>) =>
    `Showing ${total} results\n${seen.map(([s, d], i) => listing(`Pair ${i}`, s, d)).join("\n")}`;
  await page.evaluate(
    (text) => navigator.clipboard.writeText(text),
    results(3, [
      [260, 20],
      [262, 21],
      [264, 22],
    ]),
  );
  await open.getByRole("button", { name: "Paste results" }).click();
  const asking = open.locator("[data-projected-cell='Divine Orb']");
  await expect(asking).toHaveValue("18");
  await expect(asking).toBeFocused();
  if (shot) await page.screenshot({ path: `${shot}/2-suggested.png`, fullPage: true });
  await page.keyboard.press("Enter");

  // The next pair scores about the same: no search, the same reading speaks for it.
  await expect(open).toContainText("Near Grip");
  await expect(asking).toHaveValue("18");
  await expect(asking).toBeFocused();
  // Its own idea of the price instead: typing replaces the suggestion.
  await page.keyboard.type("15");
  await page.keyboard.press("Enter");

  // A much lower score: nothing near it yet. The results page, copied and pasted anywhere, is its reading.
  await expect(open).toContainText("Low Grip");
  await expect(open.getByRole("link", { name: "Check 150+" })).toBeFocused();
  const pairs: Array<[number, number]> = [
    [240, 9],
    [155, 4],
    [200, 5],
    [90, 6],
  ];
  await pasteItem(page, results(40, pairs));
  await expect(page.locator(".toast--warn")).toContainText("sort by price");
  // The same pairs, all there are: one scoring too little doesn't count.
  await pasteItem(page, results(4, pairs));
  await expect(asking).toHaveValue("4.5"); // a tenth under 5: of only six as good, the second-cheapest
  await expect(open.locator(".searches__row--on .searches__cheapest")).toHaveText(/4.*5/);
  await expect(open.locator(".market-plot circle")).toHaveCount(7);
  if (shot) await page.screenshot({ path: `${shot}/3-pasted.png`, fullPage: true });
  await asking.press("Enter");
  await expect(page.locator("body")).toContainText("3 of 3 priced");

  // Why each was priced so is kept with the price.
  const kept = await page.evaluate(async () => {
    const schemaModule = "/src/db/schema.ts";
    const { db } = await import(/* @vite-ignore */ schemaModule);
    const items = await db.items.orderBy("id").toArray();
    return items.map((i: { expected: Array<Record<string, unknown>> }) => i.expected.at(-1));
  });
  expect(kept).toMatchObject([
    { price: { amount: 4.5 }, basis: { build: "Ice Shot", score: 153, accepted: true } },
    { price: { amount: 15 }, basis: { suggested: 18, accepted: false } },
    { price: { amount: 18 }, basis: { suggested: 18, accepted: true } },
  ]);

  // The trade page's script, on a listing as the site draws it: what its button copies is read the same way.
  const copied = await runScript(
    page,
    script,
    "https://trade.test/trade2/search/poe2/Standard/abc",
    `<div>Showing 100 results (927 matched)</div><div class="resultset">${row}</div>`,
    (site) => site.getByRole("button", { name: "Copy for Profit Forge" }).click(),
  );
  expect(JSON.parse(copied)).toMatchObject({
    league: "Standard",
    total: 927,
    byPrice: true,
    listings: [
      {
        name: "Maelström Talons",
        base: "Grand Bracers",
        itemLevel: 82,
        ev: 339,
        corrupted: true,
        sum: 274.7,
        price: { amount: 12, currency: "Divine Orb" },
        listed: "44 minutes ago",
      },
    ],
  });
  expect(JSON.parse(copied).listings[0].modifiers).toContainEqual({
    text: "+2 to Level of all Projectile Skills",
    kind: "desecrated",
    tier: "S1",
  });
  expect(copied).not.toContain("seller");
  await page.getByText("Best Grip").first().click();
  await expect(open).toContainText("Best Grip");
  await pasteItem(page, copied);
  // It has no attack speed, one of the two asked for by themselves; left out at a click, it is a rival.
  await expect(open).not.toContainText("as good for less");
  const speed = open.locator(".must").getByRole("button", { name: /attack speed/i });
  await expect(speed).toHaveAttribute("aria-pressed", "true");
  await speed.click();
  await expect(open).toContainText("1 as good for less than yours");

  // Why each listing scores what it does: the same ones as a table, capped by price.
  await open.getByRole("button", { name: "Table" }).click();
  await open.getByRole("button", { name: "All 8" }).click();
  await expect(open.locator(".listings__row")).toHaveCount(8);
  // Pointed at, a listing shows itself: its prefixes, then its suffixes.
  const talons = open.locator(".listings__row", { hasText: "Maelström Talons" });
  await talons.hover();
  const tip = open.locator(".listings__tip");
  await expect(tip).toContainText("+2 to Level of all Projectile Skills");
  const affixes = await tip.locator(".market-plot__tier").allTextContents();
  expect(affixes.map((t) => t[0])).toEqual(affixes.map((t) => t[0]).sort());
  await talons.click();
  await expect(open.locator(".listings")).toContainText("2 × 105");
  await open.locator(".listings input").fill("5");
  await page.keyboard.press("Enter");
  await expect(open.locator(".listings__row")).toHaveCount(2);
  if (shot) await page.screenshot({ path: `${shot}/4-script.png`, fullPage: true });

  await page.getByRole("button", { name: "Close batch" }).click();
  await expect(page.locator("body")).toContainText("This batch is closed");
  expect(errors, "no page errors").toEqual([]);
});
