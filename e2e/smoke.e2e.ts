import { expect, type Page, test } from "@playwright/test";

/**
 * The golden path, as the user does it: craft → variant with a plan → batch →
 * paste a base → start crafting → apply the plan → paste the result → sell it
 * → read the profit. Prices are mocked so every figure below is exact:
 * 1 div = 400 ex = 20 c, 1 Regal Orb = 4 ex. Asserts the two-snapshot math
 * (base 5 ex + one regal 4 ex = 9 ex; sold for 20 ex → 11 ex profit).
 */

const RATES: Record<string, number> = {
  "Exalted Orb": 1 / 400,
  "Chaos Orb": 1 / 20,
  "Regal Orb": 1 / 100,
};

const BASE = `Item Class: Quarterstaves
Rarity: Normal
Bolting Quarterstaff
--------
Physical Damage: 44-90
Critical Hit Chance: 10.00%
Attacks per Second: 1.40
--------
Requirements:
Level: 78
Dex: 100
Int: 50
--------
Item Level: 82
--------
{ Implicit Modifier — Damage, Elemental, Lightning }
100% of Physical Damage Converted to Lightning Damage (implicit)
--------
Note: ~b/o 5 exalted
`;

const RESULT = BASE.replace(
  "Rarity: Normal\nBolting Quarterstaff",
  "Rarity: Rare\nDoom Whorl\nBolting Quarterstaff",
)
  .replace("--------\nNote: ~b/o 5 exalted\n", "")
  .concat(
    `--------
{ Prefix Modifier "Flaring" (Tier: 1) — Damage, Physical, Attack }
165(150-179)% increased Physical Damage
{ Suffix Modifier "of the Bear" (Tier: 3) — Attribute }
+30(29-32) to Strength
`,
  );

/** Stand in for poe.ninja behind the Vite proxy: one league, fixed rates, no network. */
async function mockPrices(page: Page) {
  await page.route("**/proxy/ninja/**", async (route) => {
    const url = route.request().url();
    if (url.includes("index-state")) {
      return route.fulfill({ json: { economyLeagues: [{ name: "Standard", hardcore: false }] } });
    }
    const type = new URL(url).searchParams.get("type");
    const entries = type === "Currency" ? Object.entries(RATES) : [];
    return route.fulfill({
      json: {
        lines: entries.map(([name, primaryValue]) => ({ id: name, primaryValue })),
        items: entries.map(([name]) => ({ id: name, name })),
      },
    });
  });
}

/** An in-game Ctrl+V: the app listens for paste on the document, wherever focus is. */
async function pasteItem(page: Page, text: string) {
  await page.locator("body").click({ position: { x: 700, y: 990 } });
  await page.evaluate((t) => {
    const dt = new DataTransfer();
    dt.setData("text/plain", t);
    (document.activeElement ?? document.body).dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  }, text);
}

test("craft → batch → base → plan → result → sale → profit", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await mockPrices(page);
  await page.goto("/");
  // The startup snapshot has landed once the header reads the mocked anchor.
  await expect(page.locator("body")).toContainText("400");

  // Craft, then a variant whose standard plan is one Regal Orb.
  await page.fill("input[placeholder^='New craft']", "Smoke craft");
  await page.keyboard.press("Enter");

  // Research: two wishes. Physical damage is premium (one click on the
  // class control); strength lands as a filler with no build %.
  await page.click("button.tab:has-text('Research')");
  const addMod = page.locator("input[placeholder^='Add a modifier']");
  await addMod.fill("increased physical damage");
  await expect(page.locator(".popover__item").first()).toContainText("Physical Damage");
  await addMod.press("Enter");
  await addMod.fill("to strength");
  await expect(page.locator(".popover__item").first()).toContainText("Strength");
  await addMod.press("Enter");
  const modRows = page.locator("table.mods tbody tr");
  await expect(modRows).toHaveCount(2);
  await modRows.nth(0).locator("input").first().fill("50");
  await modRows.nth(0).locator("input").first().press("Enter");
  await modRows.nth(0).locator(".class-picker__cell", { hasText: "P" }).click();
  await modRows.nth(1).locator(".class-picker__cell", { hasText: "F" }).click();
  await expect(modRows.nth(0).locator("[aria-pressed='true']")).toHaveText("P");

  await page.click("button.tab:has-text('Variants')");
  await page.fill("input[placeholder^='New variant']", "Regal it");
  await page.keyboard.press("Enter");
  const addMaterial = page.locator("input[placeholder='Add material…']").first();
  await addMaterial.fill("regal orb");
  await expect(page.locator(".popover__item").first()).toContainText("Regal Orb");
  await addMaterial.press("Enter");
  await expect(page.locator("text=Regal Orb").first()).toBeVisible();

  // Acquisition: paste + price + Enter. The buyout note pre-fills the price.
  await page.click("button:has-text('Start batch')");
  await pasteItem(page, BASE);
  const row = page.locator(".lrow").first();
  await expect(row).toContainText("Bolting Quarterstaff");
  await expect(page.locator("input:focus")).toHaveValue("5");
  await page.keyboard.press("Enter");
  await expect(page.locator("text=bases").first()).toContainText("5");

  // Crafting: the frozen craft-time snapshot, then the plan on every item.
  await page.click("button:has-text('Start crafting')");
  await expect(page.locator("text=Craft-time prices")).toBeVisible();
  await page.click("button:has-text('Apply plan to all')");
  const regal = row.locator(".mat-slot");
  await expect(regal).toHaveCount(1);
  await expect(regal.locator(".mat-slot__qty")).toHaveText("1");
  await expect(row.locator(".craft-cost")).toContainText(/5.*\+.*4.*=.*9/);
  // One more on the same spot — the slot fills in place, nothing is inserted —
  // and the × takes back exactly one.
  await regal.locator(".mat-slot__btn").click();
  await expect(regal).toHaveCount(1);
  await expect(regal.locator(".mat-slot__qty")).toHaveText("2");
  await expect(row.locator(".craft-cost")).toContainText(/5.*\+.*8.*=.*13/);
  await regal.hover();
  await regal.locator(".mat-slot__x").click();
  await expect(regal.locator(".mat-slot__qty")).toHaveText("1");
  await expect(row.locator(".craft-cost")).toContainText(/5.*\+.*4.*=.*9/);

  // The result is matched to its base by what it kept.
  await pasteItem(page, RESULT);
  await expect(row).toContainText("Doom Whorl");
  await expect(row).toContainText("Re-paste result");
  // Graded on capture: a mid-roll T1 premium (170 × 0.964 → 164), a T3 filler (10 × 0.48 → 5),
  // two relevant × 0.8 → 135.
  await expect(row.locator(".pill--muted").first()).toHaveText(/P1\s*F1.*135/);

  // Sale: type the amount in the exalt cell, Enter. Revenue freezes now.
  await page.goto("/#/inventory");
  const sale = page.locator("[data-sale-cell='Exalted Orb']").first();
  await sale.fill("20");
  await sale.press("Enter");
  await expect(page.locator(".toast", { hasText: "Sold." })).toBeVisible();

  // Profit is the difference of the two frozen figures: 20 − 9 = 11 ex.
  await page.goto("/#/summary");
  const tile = (label: string) =>
    page.locator(".tile", { has: page.getByText(label, { exact: true }) });
  await expect(tile("Profit")).toContainText("+11");
  await expect(tile("Cost")).toContainText(/9.*bases 5.*materials 4/);

  expect(errors, "no page errors").toEqual([]);
});
