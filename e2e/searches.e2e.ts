import { expect, type Page, test } from "@playwright/test";
import { mockPrices, pasteItem } from "./support";

/**
 * One pair of gloves, two builds: which weights are shown is a click, what it
 * must have is asked for whichever build is checked, a copied page finds its
 * own build, and every search tried stays a click away. The trade site is
 * never opened.
 */

const shot = process.env.SEARCHES_SHOTS;

const GLOVES = `Item Class: Gloves
Rarity: Rare
Damnation Vise
Polished Bracers
--------
Item Level: 81
--------
{ Prefix Modifier "Icy" (Tier: 3) — Damage, Cold, Attack }
Adds 10(8-12) to 20(16-22) Cold damage to Attacks
{ Suffix Modifier "of the Ice" (Tier: 2) — Cold, Resistance }
+40(36-40)% to Cold Resistance
{ Suffix Modifier "of Speed" (Tier: 1) — Attack, Speed }
10(8-10)% increased Attack Speed
{ Suffix Modifier "of the Wind" (Tier: 1) — Attribute }
+30(28-33) to Dexterity`;

const SPEED = "explicit.stat_681332047";
const COLD = "explicit.stat_4067062424";
const RESISTS = [
  "explicit.stat_3372524247",
  "explicit.stat_4220027924",
  "explicit.stat_1671376347",
];
const TOTAL = "pseudo.pseudo_total_elemental_resistance";
const DEX = "explicit.stat_3261801346";

/** Speed, cold damage and each element's resistance, by build. */
const BUILDS = { deadeye: [5, 2, 0.5], infiltrator: [5.2, 1, 0.4] };

async function seed(page: Page) {
  await page.evaluate(
    async ({ text, builds, ids }) => {
      const load = (path: string) => import(/* @vite-ignore */ path);
      const { db } = await load("/src/db/schema.ts");
      const { parseItemText } = await load("/src/domain/item-text/parse.ts");
      const { encodeTradeLink } = await load("/src/knowledge/trade-link.ts");
      const snap = (await db.snapshots.toArray())[0];
      const at = new Date().toISOString();
      const row = { createdAt: at, updatedAt: at, archived: false };
      const weighted = async ([id, [speed, cold, resist]]: [string, number[]]) => {
        const filters = [
          { id: ids.SPEED, value: { weight: speed } },
          { id: ids.COLD, value: { weight: cold } },
          ...ids.RESISTS.map((r: string) => ({ id: r, value: { weight: resist } })),
        ];
        const query = { stats: [{ type: "weight", filters }] };
        const base = "https://www.pathofexile.com/trade2/search/poe2/Standard/H4sIAAAA";
        const url = await encodeTradeLink(base, query);
        return { id, name: id, weights: { id: `w-${id}`, at, url, query } };
      };
      await db.crafts.add({
        ...row,
        id: "c",
        name: "Gloves",
        links: [],
        desiredMods: [],
        outcomeTiers: [],
        builds: await Promise.all(Object.entries(builds).map(weighted)),
        premium: [
          {
            at,
            url: "https://meetthemarket.test/base/1",
            title: "Polished Bracers",
            mods: [
              { text: "#% increased Attack Speed", below: 100, above: 50 },
              { text: "# to Dexterity", below: 900, above: 50 },
            ],
          },
        ],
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
    },
    { text: GLOVES, builds: BUILDS, ids: { SPEED, COLD, RESISTS } },
  );
}

const decoded = (page: Page, url: string | null) =>
  page.evaluate(async (link) => {
    const path = "/src/knowledge/trade-link.ts";
    const { decodeTradeLink } = await import(/* @vite-ignore */ path);
    return decodeTradeLink(link);
  }, url);

/** What the script copies off the page `url` opens: as good as the gloves, at these prices. */
const copied = (url: string | null, total: number, prices: number[]) =>
  JSON.stringify({
    profitForge: "trade-page",
    url,
    total,
    byPrice: true,
    listings: prices.map((amount, i) => ({
      name: `Pair ${amount} ${i}`,
      base: "Polished Bracers",
      price: { amount, currency: "Divine Orb" },
      listed: "an hour ago",
      modifiers: [
        { text: "Adds 20 to 30 Cold damage to Attacks", kind: "explicit" },
        { text: "+45% to Cold Resistance", kind: "explicit" },
        { text: "16% increased Attack Speed", kind: "explicit" },
        { text: "+33 to Dexterity", kind: "explicit" },
      ],
    })),
  });

test("one item for two builds: what it must have is shared, a page finds its build, searches stay", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await mockPrices(page, { "Exalted Orb": 1 / 400, "Chaos Orb": 1 / 50 });
  await page.goto("/");
  await expect(page.locator("body")).toContainText("400");
  await seed(page);
  await page.goto("/#/batch/b");
  const item = page.locator("#item-i");
  await item.locator(".item-name").click();

  // 50 + 30 + 20 and 52 + 15 + 16: the weights are the first's until the other is clicked.
  const build = (name: RegExp) => item.locator(".build-strip").getByRole("button", { name });
  await expect(build(/deadeye.*100/)).toHaveAttribute("aria-pressed", "true");
  const speedLine = item.locator(".mod-grid li", { hasText: "Attack Speed" });
  await expect(speedLine).toContainText("50");
  // On dear items five times as often as its commonness explains, or so.
  await expect(speedLine.getByTitle(/^50 dear items have it/)).toBeVisible();

  // Dexterity is asked for by hand; the other build's check asks for it as well.
  await item
    .locator(".must")
    .getByRole("button", { name: /^dexterity/ })
    .click();
  await build(/infiltrator/).click();
  await expect(speedLine).toContainText("52");
  const check = item.getByRole("link", { name: /^Check/ });
  const asks = async () => {
    const { stats } = await decoded(page, await check.getAttribute("href"));
    return stats[1].filters.map((f: { id: string }) => f.id);
  };
  await expect.poll(asks).toContain(DEX);
  // The three resistances weigh the same: one total stands for them.
  const infiltrator = await check.getAttribute("href");
  const weighed = (await decoded(page, infiltrator)).stats[0].filters;
  expect(weighed.map((f: { id: string }) => f.id)).toEqual([SPEED, COLD, TOTAL]);

  // Its page is pasted while the other build is in view: it lands where it belongs.
  await build(/deadeye/).click();
  await expect(check).not.toHaveAttribute("href", infiltrator ?? "");
  await expect.poll(asks).toContain(DEX);
  const deadeye = await check.getAttribute("href");
  await pasteItem(page, copied(infiltrator, 300, [10, 11, 12]));
  const rows = item.locator(".searches__row");
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("infiltrator");
  await expect(rows.first()).toContainText("Ask 11 div");
  await expect(build(/infiltrator/)).toHaveAttribute("aria-pressed", "true");

  await pasteItem(page, copied(deadeye, 20, [20, 21, 22]));
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText("deadeye");
  await expect(rows.first()).toContainText("20 few");
  await expect(rows.first()).toHaveClass(/--on/);
  if (shot) await item.screenshot({ path: `${shot}/1-two-builds.png` });

  // One must-have less is a search of its own, not checked yet; the others stay where they are.
  await item
    .locator(".must")
    .getByRole("button", { name: /^dexterity/ })
    .click();
  await expect(rows).toHaveCount(3);
  await expect(rows.first()).toContainText("Not checked yet");
  await expect(rows.nth(1)).toContainText("Ask 20 div");
  if (shot) await item.screenshot({ path: `${shot}/2-not-checked.png` });
  // Back to an earlier one: its build and its must-haves with it.
  await rows
    .nth(2)
    .getByRole("button", { name: /infiltrator/ })
    .click();
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(1)).toHaveClass(/--on/);
  await expect(build(/infiltrator/)).toHaveAttribute("aria-pressed", "true");
  await expect(item.locator(".must").getByRole("button", { name: /^dexterity/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  // Asked from a row, the row says so, and the price remembers whose listings it rests on.
  await rows.first().getByRole("button", { name: "Ask 20 div" }).click();
  await expect(rows.first()).toContainText("asked 20");
  const basis = await page.evaluate(async () => {
    const path = "/src/db/schema.ts";
    const { db } = await import(/* @vite-ignore */ path);
    return (await db.items.get("i")).expected.at(-1).basis;
  });
  expect(basis).toMatchObject({ build: "deadeye", accepted: true, suggested: 20 });
  expect(errors, "no page errors").toEqual([]);
});
