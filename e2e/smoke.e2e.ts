import { expect, test } from "@playwright/test";
import { mockPrices, pasteItem } from "./support";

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

test("craft → batch → base → plan → result → sale → profit", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await mockPrices(page, RATES);
  await page.goto("/");
  // The startup snapshot has landed once the header reads the mocked anchor.
  await expect(page.locator("body")).toContainText("400");

  // Craft, then a variant whose standard plan is one Regal Orb.
  await page.fill("input[placeholder^='New craft']", "Smoke craft");
  await page.keyboard.press("Enter");

  // Research: two wishes. Physical damage is premium (one click on the
  // class control); strength lands as a filler with no build %.
  await page.click("button.tab:has-text('Modifiers')");
  const addMod = page.locator("input[placeholder^='Add a modifier']");
  await addMod.fill("increased physical damage");
  await expect(page.locator(".popover__item").first()).toContainText("Physical Damage");
  await addMod.press("Enter");
  // The new row takes focus in its Build % (type it next); let it land
  // before typing the next wish, or the focus can move mid-fill.
  const modRows = page.locator("table.mods tbody tr");
  await expect(modRows.nth(0).locator("input").first()).toBeFocused();
  await addMod.fill("to strength");
  await expect(page.locator(".popover__item").first()).toContainText("Strength");
  await addMod.press("Enter");
  await expect(modRows).toHaveCount(2);
  await modRows.nth(0).locator("input").first().fill("50");
  await modRows.nth(0).locator("input").first().press("Enter");
  await modRows.nth(0).locator(".class-picker__cell", { hasText: "P" }).click();
  await modRows.nth(1).locator(".class-picker__cell", { hasText: "F" }).click();
  await expect(
    modRows.nth(0).locator(".class-picker:not(.use-picker) [aria-pressed='true']"),
  ).toHaveText("P");

  await page.click("button.tab:has-text('Variants')");
  await page.fill("input[placeholder^='New variant']", "Regal it");
  await page.keyboard.press("Enter");
  const addMaterial = page.locator("input[placeholder='Add material…']").first();
  await addMaterial.fill("regal orb");
  await expect(page.locator(".popover__item").first()).toContainText("Regal Orb");
  await addMaterial.press("Enter");
  await expect(page.locator("text=Regal Orb").first()).toBeVisible();
  // The plan row prices its quantity three ways: 4 ex = 0.2 c = 0.01 div.
  await expect(
    page.locator(".row", { hasText: "Regal Orb", has: page.locator(".price-cols") }),
  ).toContainText(/4\s*0\.2\s*0\.01/);

  // Acquisition: paste + price + Enter. The buyout note pre-fills the price.
  await page.click("button:has-text('Start batch')");
  // Paste once the batch page is up: before, nothing on screen takes it.
  await expect(page.getByLabel("Paste item text")).toBeVisible();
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
  // The price toolbox reads one regal three ways: 4 ex = 0.2 c = 0.01 div.
  await page.getByRole("button", { name: "Prices", exact: true }).click();
  await expect(page.locator(".conv tr", { hasText: "Regal Orb" })).toContainText(
    /4\s*0\.2\s*0\.01/,
  );
  await page.getByRole("button", { name: "Close prices" }).click();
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

  // A one-off on this item only: "+", a few letters, Enter. One chaos = 20 ex.
  // Its slot joins the row; the × takes it back as cheaply.
  await row
    .getByRole("button", { name: "Add a one-off material to this item", exact: true })
    .click();
  await page.keyboard.type("chaos orb");
  await expect(page.locator(".popover__item").first()).toContainText("Chaos Orb");
  await page.keyboard.press("Enter");
  const chaos = row.locator(".mat-slot").nth(1);
  await expect(chaos.locator(".mat-slot__qty")).toHaveText("1");
  await expect(row.locator(".craft-cost")).toContainText(/5.*\+.*24.*=.*29/);
  await chaos.hover();
  await expect(page.getByRole("tooltip")).toContainText("Chaos Orb");
  await chaos.locator(".mat-slot__x").click();
  await expect(row.locator(".mat-slot")).toHaveCount(1);
  await expect(row.locator(".craft-cost")).toContainText(/5.*\+.*4.*=.*9/);

  // The result is matched to its base by what it kept.
  await pasteItem(page, RESULT);
  await expect(row).toContainText("Doom Whorl");
  await expect(row).toContainText("Re-paste result");
  // Graded on capture: a mid-roll T1 premium (170 × 0.964 → 164), a T3 filler (10 × 0.48 → 5),
  // two relevant × 0.8 → 135.
  await expect(row.locator(".craft-grade")).toHaveText(/^135\s*P1\s*F1/);

  // Another base bought mid-craft: "Add another item", then the paste joins
  // the batch as a new base (same base type, so it is not taken for a result)
  // with its buyout ready in the price cell. Removing it is two clicks.
  await page.getByRole("button", { name: "Add another item", exact: true }).click();
  await expect(page.locator("#batch-paste")).toContainText("joins the batch as a new base");
  await pasteItem(page, BASE);
  await expect(page.locator(".lrow")).toHaveCount(2);
  await expect(page.locator("input:focus")).toHaveValue("5");
  await page.keyboard.press("Enter");
  const added = page.locator(".lrow", { hasNotText: "Doom Whorl" });
  await added.getByRole("button", { name: "Remove", exact: true }).click();
  await added.getByRole("button", { name: "Remove item?" }).click();
  await expect(page.locator(".lrow")).toHaveCount(1);

  // Sale: type the amount in the exalt cell, Enter. Revenue freezes now.
  // First the asking price, on the opened item: one cell per currency;
  // 25 typed in the divine cell, "e" moves it to the exalt cell, Enter.
  await page.goto("/#/inventory/unsold");
  await page.locator(".lrow__main").first().click();
  const asking = (c: string) => page.locator(`.expect [data-projected-cell='${c}']`);
  await asking("Divine Orb").fill("25");
  await asking("Divine Orb").press("e");
  await expect(asking("Exalted Orb")).toBeFocused();
  await expect(asking("Exalted Orb")).toHaveValue("25");
  await page.keyboard.press("Enter");
  // The asking price sits on the row, beside the cells the sale is typed in.
  await expect(page.locator(".lrow__main").first()).toContainText(/proj\s*25/);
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
  // The sale against the price first asked: 20 of 25 ex is −20%.
  await page.locator(".lrow__main").first().click();
  await expect(page.locator("tr.items__row").first()).toContainText("−20%");

  // The toolbox is on every page; away from a batch it is the favorites.
  await page.getByRole("button", { name: "Prices", exact: true }).click();
  const favorite = page.locator("input[placeholder='Add a favorite…']");
  await favorite.fill("regal orb");
  await expect(page.locator(".popover__item").first()).toContainText("Regal Orb");
  await favorite.press("Enter");
  await expect(page.locator(".conv tr", { hasText: "Regal Orb" })).toContainText(
    /4\s*0\.2\s*0\.01/,
  );
  await page.getByRole("button", { name: "Close prices" }).click();

  // Back to the batch in hand from the rail, whatever its craft.
  await page.getByRole("link", { name: "Batches" }).click();
  await page.locator(".lrow", { hasText: "Smoke craft" }).getByText("Batch #1").click();
  await expect(page.locator("h1", { hasText: "Batch #1" })).toBeVisible();

  expect(errors, "no page errors").toEqual([]);
});
