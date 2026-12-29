import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { mockPrices, pasteItem, runScript } from "./support";

/**
 * What modifiers are worth: the scripts on poe.ninja and meetthemarket.gg
 * (on their own markup, never on the sites) copy what the Modifiers tab
 * takes; a weight typed there and a pair change the scores on the Builds
 * tab, whose score bands stand beside the old searches.
 */

const shot = process.env.WORTH_SHOTS;
const link = readFileSync("src/test/fixtures/weighted-link.txt", "utf8").trim();
const premiumRows = readFileSync("src/test/fixtures/premium-rows.txt", "utf8");
const script = (name: string) => readFileSync(`public/scripts/${name}.user.js`, "utf8");

const LEVELS = "# to Level of all Projectile Skills";
const RARITY = "#% increased Rarity of Items found";

/** A list as poe.ninja draws one: 60 modifiers, only those in view in the page. */
const NINJA = `
<div>Found 5,686 characters.</div>
<section><header><h2>Gloves Mods</h2></header>
<div data-filter-list="true"><div class="filter-list" style="position:relative;height:300px;overflow-y:auto">
<div style="height:2160px"></div></div></div></section>
<script>
  const names = ["${RARITY}", "#% increased Cast Speed"];
  for (let i = names.length; i < 60; i++) names.push("Modifier " + i);
  const list = document.querySelector(".filter-list");
  const draw = () => {
    for (const li of list.querySelectorAll("li")) li.remove();
    const first = Math.floor(list.scrollTop / 36);
    names.slice(first, first + 10).forEach((name, i) => {
      const li = document.createElement("li");
      li.dataset.filterDimension = "itemmods-Gloves";
      li.dataset.filterKey = name;
      li.dataset.filterSelected = "false";
      li.style.cssText = "position:absolute;height:36px;top:" + (first + i) * 36 + "px";
      li.innerHTML = '<div class="filter-list-cell" style="background: linear-gradient(to left, red ' +
        (45.25 - (first + i) / 2) + '%, transparent 0%)"><span>' + name + '</span><span class="filter-percentage">45%</span></div>';
      list.append(li);
    });
  };
  list.addEventListener("scroll", draw);
  draw();
</script>`;

async function seed(page: Page) {
  await page.evaluate(
    async ({ link, rarity }) => {
      const load = (path: string) => import(/* @vite-ignore */ path);
      const { db } = await load("/src/db/schema.ts");
      const { setBuildWeights } = await load("/src/features/pricing/weights.repo.ts");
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
        baseEstimate: { amount: 2, currency: "Divine Orb" },
      });
      await setBuildWeights("c", "ice", link);
      const craft = await db.crafts.get("c");
      // 40 pairs, dearer the faster they are; every third has rarity, and asks half as much again.
      const listings = Array.from({ length: 40 }, (_, i) => {
        const speed = 5 + (i % 10);
        const rare = i % 3 === 0;
        return {
          name: `Pair ${i}`,
          base: "Grand Bracers",
          modifiers: [
            { text: "+1 to Level of all Projectile Skills", kind: "explicit" },
            { text: `${speed}% increased Attack Speed`, kind: "explicit" },
            ...(rare ? [{ text: rarity.replace("#", "15"), kind: "explicit" }] : []),
          ],
          price: {
            amount: Number((speed * (rare ? 1.5 : 1) * (1 + (i % 4) / 50)).toFixed(2)),
            currency: "Divine Orb",
          },
          sum: Number((105 + speed * 4.8).toFixed(1)),
          corrupted: false,
          listed: "2 hours ago",
        };
      });
      await db.marketPages.add({
        id: "p",
        at,
        craftId: "c",
        buildId: "ice",
        weightsId: craft.builds[0].weights.id,
        league: snap.league,
        total: 40,
        asked: 120,
        cheapest: true,
        listings,
      });
    },
    { link, rarity: RARITY },
  );
}

test("other sites' data and the market's own say what a modifier is worth; weights change every score", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await mockPrices(page, { "Exalted Orb": 1 / 400, "Chaos Orb": 1 / 50 });
  await page.goto("/");
  await expect(page.locator("body")).toContainText("400");
  await seed(page);

  await page.goto("/#/craft/c/modifiers");
  const worth = page.locator(".worth");
  const line = (name: string) => worth.locator("tr", { hasText: name });
  await expect(line(LEVELS)).toBeVisible();

  // meetthemarket.gg: the badge finds the jackpot the bars hide, and sorting puts it first.
  const premium = await runScript(
    page,
    script("meetthemarket"),
    "https://market.test/bracers",
    `<h1>Bracers</h1>${premiumRows}`,
    async (site) => {
      await expect(site.locator(".profit-forge-times")).toHaveCount(4);
      const top = (name: string) =>
        site
          .locator("div.grid", { hasText: name })
          .evaluate((el) => el.getBoundingClientRect().top);
      expect(await top("Fire Resistance")).toBeLessThan(await top("Projectile Skills"));
      await site.getByRole("button", { name: "Sort by premium" }).click();
      expect(await top("Projectile Skills")).toBeLessThan(await top("Fire Resistance"));
      if (shot) await site.screenshot({ path: `${shot}/1-premium.png` });
      await site.getByRole("button", { name: "Copy for Profit Forge" }).click();
    },
  );
  expect(JSON.parse(premium).mods).toEqual([
    { text: "#% to Fire Resistance", below: 5963, above: 99 },
    { text: LEVELS, below: 51, above: 74 },
    {
      text: "#% increased Duration of Damaging Ailments on Enemies",
      tag: "crafted",
      below: 2,
      above: 0,
    },
    // Where the site stops counting.
    { text: "# to maximum Mana", below: 10_000, above: 895, orMore: true },
  ]);
  await pasteItem(page, premium);
  await expect(line(LEVELS)).toContainText("×");

  // poe.ninja: one copy takes the whole list, not just the rows in view.
  const usage = await runScript(
    page,
    script("poe-ninja"),
    "https://ninja.test/poe2/builds/x",
    NINJA,
    (site) => site.getByRole("button", { name: "Copy" }).click(),
  );
  expect(JSON.parse(usage)).toMatchObject({ characters: 5686, title: "Gloves Mods" });
  expect(JSON.parse(usage).mods).toHaveLength(60);
  expect(JSON.parse(usage).mods[0]).toEqual({ text: RARITY, pct: 45.25 });
  await pasteItem(page, usage);
  await expect(page.locator("body")).toContainText("5,686 characters");

  // An attack build has no use for cast speed: only rarity is worth looking at among the rest.
  await page.getByRole("button", { name: "attacks", exact: true }).click();
  await page.getByRole("button", { name: /more seen elsewhere/ }).click();
  await expect(line(RARITY)).toContainText("45%");
  await expect(line("Cast Speed")).toHaveCount(0);

  // The listings say rarity asks half as much again: the weight to try is one click.
  await expect(line(RARITY)).toContainText(/1\.[45]\d×/);
  const asks = line(RARITY).getByRole("button", { name: /^[\d.]+$/ });
  await expect(asks).toBeVisible();
  if (shot) await page.screenshot({ path: `${shot}/2-worth.png`, fullPage: true });
  await asks.click();
  const weight = line(RARITY).locator("input").first();
  await expect(weight).not.toHaveValue("");
  await expect(asks).toHaveCount(0);

  // A pair counts its points over.
  await page.getByRole("button", { name: "Pair" }).click();
  await page.getByLabel("First modifier").selectOption(LEVELS);
  await page.getByLabel("Second modifier").selectOption(RARITY);
  await expect(page.locator(".worth__pair")).toContainText("listings");

  // The Builds tab: every listing captured, scored by those weights; score bands against the cost.
  await page.goto("/#/craft/c/builds");
  await expect(page.locator(".market-plot circle")).toHaveCount(40);
  await expect(page.locator(".score-bucket").last()).toContainText("×");
  await page.getByRole("button", { name: "Show 40 listings" }).click();
  await expect(page.locator(".listings__row").first()).toContainText("projectile levels");
  if (shot) await page.screenshot({ path: `${shot}/3-builds.png`, fullPage: true });

  // The scripts install from Settings, served as they are.
  await page.goto("/#/settings");
  const install = page.getByRole("link", { name: "Install" });
  await expect(install).toHaveCount(3);
  for (const a of await install.all()) {
    const file = await page.request.get((await a.getAttribute("href")) ?? "");
    expect(await file.text()).toContain("// ==UserScript==");
  }
  expect(errors, "no page errors").toEqual([]);
});
