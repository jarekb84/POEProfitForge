import { expect, type Page, test } from "@playwright/test";
import { mockPrices, pasteItem } from "./support";

/**
 * A ring whose worth is in having both manas: only rings with both set its
 * price, the check asks the site for them, a search narrowed on the site is
 * compared the same way, and a modifier the weights miss is weighed on the
 * item. The trade site is never opened.
 */

const shot = process.env.PAIRS_SHOTS;

const RING = `Item Class: Rings
Rarity: Rare
Onslaught Nail
Topaz Ring
--------
Item Level: 82
--------
{ Prefix Modifier "Zaffre" (Tier: 1) — Mana }
+200(165-200) to maximum Mana
{ Desecrated Prefix Modifier "Kurgal's" (Tier: 1) — Mana }
7(4-7)% increased maximum Mana
{ Suffix Modifier "of Excavation" (Tier: 1) }
16(15-18)% increased Rarity of Items found
{ Suffix Modifier "of Nirvana" (Tier: 1) — Mana }
60(60-69)% increased Mana Regeneration Rate`;

const MANA = "explicit.stat_1050105434";
const MORE = "explicit.stat_2748665614";
const RARITY = "explicit.stat_3917489142";

/** [life, price, mana, more mana, rarity]: life alone reaches the ring's score too. */
type Seen = [life: number, div: number, mana?: number, more?: number, rarity?: number];

async function seed(page: Page, listings: Seen[]) {
  await page.evaluate(
    async ({ text, listings, ids }) => {
      const load = (path: string) => import(/* @vite-ignore */ path);
      const { db } = await load("/src/db/schema.ts");
      const { parseItemText } = await load("/src/domain/item-text/parse.ts");
      const snap = (await db.snapshots.toArray())[0];
      const at = new Date().toISOString();
      const row = { createdAt: at, updatedAt: at, archived: false };
      const query = {
        stats: [
          {
            type: "weight",
            filters: [
              { id: ids.MANA, value: { weight: 1 } },
              { id: ids.MORE, value: { weight: 10 } },
              { id: "explicit.stat_3299347043", value: { weight: 1 } },
            ],
          },
        ],
        filters: { type_filters: { filters: { category: { option: "armour.helmet" } } } },
      };
      // A link that decodes, so the check has an address to write its own search into.
      const { encodeTradeLink } = await load("/src/knowledge/trade-link.ts");
      const base = "https://www.pathofexile.com/trade2/search/poe2/Standard/H4sIAAAA";
      const url = await encodeTradeLink(base, query);
      await db.crafts.add({
        ...row,
        id: "c",
        name: "Rings",
        links: [],
        desiredMods: [],
        outcomeTiers: [],
        builds: [
          {
            id: "arc",
            name: "Mana Stacker",
            weights: { id: "w", at, url, query },
            worth: {
              mods: [],
              together: [
                { id: "t", refs: ["# to maximum Mana", "#% increased maximum Mana"], times: 1.5 },
              ],
            },
          },
        ],
      });
      await db.variants.add({
        ...row,
        id: "v",
        craftId: "c",
        name: "Rares",
        baseLinks: [],
        standard: [{ currency: "Chaos Orb", qty: 1 }],
        situational: [],
      });
      await db.batches.add({
        id: "b",
        craftId: "c",
        variantId: "v",
        league: snap.league,
        number: 1,
        stage: "crafting",
        craftingSnapshotId: snap.id,
        createdAt: at,
      });
      await db.items.add({
        id: "i",
        batchId: "b",
        variantId: "v",
        craftId: "c",
        status: "crafted",
        base: parseItemText(text),
        result: parseItemText(text),
        resultCapturedAt: at,
        acquiredAt: at,
        applications: [],
        createdAt: at,
        updatedAt: at,
      });
      await db.marketPages.add({
        id: "p",
        at,
        craftId: "c",
        buildId: "arc",
        league: snap.league,
        query: { stats: [{ ...query.stats[0], value: { min: 250 } }] },
        asked: 250,
        total: 900,
        cheapest: true,
        listings: listings.map(([life, amount, mana, more, rarity], i) => ({
          name: `Ring ${i}`,
          base: "Topaz Ring",
          modifiers: [
            { text: `+${life} to maximum Life`, kind: "explicit" },
            ...(mana ? [{ text: `+${mana} to maximum Mana`, kind: "explicit" }] : []),
            ...(more ? [{ text: `${more}% increased maximum Mana`, kind: "explicit" }] : []),
            ...(rarity
              ? [{ text: `${rarity}% increased Rarity of Items found`, kind: "explicit" }]
              : []),
          ],
          price: { amount, currency: "Divine Orb" },
          divine: amount,
          corrupted: false,
          listed: "2 hours ago",
        })),
      });
    },
    { text: RING, listings, ids: { MANA, MORE } },
  );
}

test("rings with both manas price a ring with both; the search, the row and a missing weight follow", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await mockPrices(page, { "Exalted Orb": 1 / 400, "Chaos Orb": 1 / 50 });
  await page.goto("/");
  await expect(page.locator("body")).toContainText("400");
  await seed(page, [
    [420, 1],
    [430, 1],
    [440, 1],
    [30, 4, 190, 7],
    [30, 5, 195, 7],
    [30, 10, 200, 7],
    [30, 20, 200, 7, 15],
    [30, 30, 200, 7, 17],
    [30, 40, 200, 7, 18],
  ]);
  await page.goto("/#/batch/b");
  const row = page.locator("#item-i");

  // (200 + 70) × 1.5, on the row itself.
  const score = row.locator(".craft-score");
  await expect(score).toHaveText("405");

  // Materials: a held key adds by the handful, and a burst is one application.
  const slot = row.getByRole("button", { name: "Add 1 Chaos Orb", exact: true });
  await slot.click({ modifiers: ["Shift"] });
  await slot.click({ modifiers: ["Control"] });
  await slot.click({ modifiers: ["Shift", "Control"] });
  await expect(row.locator(".mat-slot__qty")).toHaveText("65");

  await row.locator(".item-name").click();
  const guide = row.locator(".dossier");
  const inForce = guide.locator(".searches__row--on");
  // Three at 1 div score as much on life alone. The third-cheapest with both manas asks 10.
  await expect(guide.getByRole("button", { name: "Ask 9 div" })).toBeVisible();
  await expect(inForce.locator(".searches__cheapest")).toHaveText(/4.*5.*10/);
  // On the modifiers themselves.
  const must = (name: RegExp) => row.locator(".must").getByRole("button", { name });
  await expect(must(/^mana 160\+$/)).toHaveAttribute("aria-pressed", "true");
  await expect(must(/^mana 7%\+$/)).toHaveAttribute("aria-pressed", "true");

  // The check asks the site for the same: our score, both manas, and rings though the link had helmets.
  const href = await guide.getByRole("link", { name: "Check 400+" }).getAttribute("href");
  const search = await page.evaluate(async (url) => {
    const path = "/src/knowledge/trade-link.ts";
    const { decodeTradeLink } = await import(/* @vite-ignore */ path);
    return decodeTradeLink(url);
  }, href);
  expect(search.stats).toMatchObject([
    {
      type: "weight",
      value: { min: 400 },
      filters: [{ value: { weight: 1.5 } }, { value: { weight: 15 } }, {}],
    },
    {
      type: "and",
      filters: [
        { id: MANA, value: { min: 160 } },
        { id: MORE, value: { min: 7 } },
      ],
    },
  ]);
  expect(search.filters.type_filters.filters.category).toEqual({ option: "accessory.ring" });

  // Compared by rarity as well, the market is another one; and back.
  await must(/rarity/).click();
  await expect(guide.getByRole("button", { name: "Ask 35 div" })).toBeVisible();
  await expect(inForce).toContainText("rarity of items found");
  if (shot) await page.screenshot({ path: `${shot}/1-must-have.png`, fullPage: true });
  await must(/rarity/).click();
  await expect(guide.getByRole("button", { name: "Ask 9 div" })).toBeVisible();

  // Rarity added to the search on the site instead: its page is read as what it is.
  const narrowed = await page.evaluate(
    async ({ query, rarity }) => {
      const path = "/src/knowledge/trade-link.ts";
      const { encodeTradeLink } = await import(/* @vite-ignore */ path);
      query.stats[1].filters.push({ id: rarity, value: { min: 12 } });
      return encodeTradeLink(
        "https://www.pathofexile.com/trade2/search/poe2/Standard/H4sIAAAA",
        query,
      );
    },
    { query: search, rarity: RARITY },
  );
  await pasteItem(
    page,
    JSON.stringify({
      profitForge: "trade-page",
      url: narrowed,
      total: 60,
      byPrice: true,
      listings: [20, 22, 24].map((amount, i) => ({
        name: `Rare ${i}`,
        base: "Topaz Ring",
        sum: 405,
        price: { amount, currency: "Divine Orb" },
        listed: "an hour ago",
        modifiers: [
          { text: "+200 to maximum Mana", kind: "explicit" },
          { text: "7% increased maximum Mana", kind: "explicit" },
          { text: "15% increased Rarity of Items found", kind: "explicit" },
        ],
      })),
    }),
  );
  await expect(must(/^rarity of items found 12%\+$/)).toHaveAttribute("aria-pressed", "true");
  // 20, 20 and 22.
  await expect(guide.getByRole("button", { name: "Ask 20 div" })).toBeVisible();
  // And kept with it: how big that market was, and the way back to the very same search.
  await expect(inForce.getByTitle(/^A good number/)).toHaveText("60");
  await expect(inForce.getByRole("link", { name: /^Open this search/ })).toHaveAttribute(
    "href",
    narrowed ?? "",
  );
  if (shot) await page.screenshot({ path: `${shot}/3-compared.png`, fullPage: true });

  // Regeneration counts for nothing: a weight typed on its line changes the score everywhere.
  await row.getByRole("button", { name: /^Weigh 60% increased Mana Regeneration/ }).click();
  await row.locator(".weigh__pop input").fill("0.5");
  if (shot) await page.screenshot({ path: `${shot}/2-weigh.png`, fullPage: true });
  await page.keyboard.press("Enter");
  await expect(score).toHaveText("435");
  await expect(row.locator(".weigh__pop")).toHaveCount(0);

  const applied = await page.evaluate(async () => {
    const path = "/src/db/schema.ts";
    const { db } = await import(/* @vite-ignore */ path);
    return (await db.items.get("i")).applications.length;
  });
  expect(applied).toBeLessThan(3);
  expect(errors, "no page errors").toEqual([]);
});
