import { expect, type Page, test } from "@playwright/test";
import { mockPrices } from "./support";

/**
 * Builds as the relationships between the tabs: a build with its own base
 * search and results; a variant of its own copied from the general plan in
 * one click (which then prices that build alone); a wish list of its own,
 * edited apart from the craft's.
 */

const shot = process.env.BUILDS_SHOTS;
/** A build's heading row by its name ("Evasion" must not find "Armour/Evasion"). */
const heading = (page: Page, build: string) =>
  page
    .locator("table.tiers tr.tiers__group")
    .filter({ has: page.locator(".tiers__group-name", { hasText: new RegExp(`^${build}$`) }) });

async function addSearch(page: Page, build: string, name: string, price: string, base = false) {
  await heading(page, build).getByRole("button", { name: "Search", exact: true }).click();
  await expect(page.locator("input[placeholder^='Search name']")).toBeFocused();
  await page.keyboard.type(name);
  await page.keyboard.press("Tab");
  await page.keyboard.type(
    `https://www.pathofexile.com/trade2/search/poe2/Standard/${name.length}`,
  );
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await page.keyboard.type(price);
  if (base) {
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Space");
  }
  await page.keyboard.press("Enter");
  await expect(page.locator("table.tiers tr", { hasText: name })).not.toContainText("never");
}

async function addBuild(page: Page, name: string, characters: string) {
  await page.getByRole("button", { name: "Build", exact: true }).click();
  await expect(page.locator("input[placeholder^='Build name']")).toBeFocused();
  await page.keyboard.type(name);
  await page.keyboard.press("Tab");
  await page.keyboard.type(characters);
  await page.keyboard.press("Enter");
  await expect(heading(page, name)).toContainText(`${characters} characters`);
}

test("a build gets its own variant and wish list; the spread splits by build", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await mockPrices(page, { "Regal Orb": 0.5, "Exalted Orb": 0.0025 });
  await page.goto("/");

  await page.fill("input[placeholder^='New craft']", "Projectile gloves");
  await page.keyboard.press("Enter");

  // The general plan: one regal an attempt.
  await page.click("button.tab:has-text('Variants')");
  await page.fill("input[placeholder^='New variant']", "Rune and regal");
  await page.keyboard.press("Enter");
  const addMaterial = page.locator("input[placeholder='Add material…']").first();
  await addMaterial.fill("regal orb");
  await expect(page.locator(".popover__item").first()).toContainText("Regal Orb");
  await addMaterial.press("Enter");

  // Modifiers every build shares.
  await page.click("button.tab:has-text('Modifiers')");
  const addMod = page.locator("input[placeholder^='Add a modifier']");
  await addMod.fill("to armour");
  await expect(page.locator(".popover__item").first()).toContainText("Armour");
  await addMod.press("Enter");
  await expect(page.locator("table.mods tbody tr")).toHaveCount(1);

  // Two builds: one with a priced base search, each with a result.
  await page.click("button.tab:has-text('Builds')");
  await expect(page.locator("body")).toContainText("just now");
  await addBuild(page, "Armour/Evasion", "563");
  await addSearch(page, "Armour/Evasion", "AE base", "1", true);
  await addSearch(page, "Armour/Evasion", "AE 2 good", "15");
  await addBuild(page, "Evasion", "42");
  await addSearch(page, "Evasion", "EV 2 good", "3");

  // The general variant prices both builds, each at its own base cost.
  const general = page.locator(".inset", { hasText: "Rune and regal" });
  await expect(general).toContainText("AE 2 good");
  await expect(general).toContainText("EV 2 good");
  await expect(general).not.toContainText("AE base");
  await expect(general.locator("tr", { hasText: "AE 2 good" })).toContainText("10.00×");
  if (shot) await page.screenshot({ path: `${shot}/1-builds.png`, fullPage: true });

  // One click: a variant of the build's own, open on the Variants tab.
  await general
    .locator("tr.tiers__group", { hasText: "Armour/Evasion" })
    .getByRole("button", { name: "Own variant" })
    .click();
  await expect(page).toHaveURL(/\/variants\//);
  const own = page.locator(".lrow--open", { hasText: "Rune and regal — Armour/Evasion" });
  await expect(own).toBeVisible();
  // Starting from one base, the bar shows only its search.
  await expect(own).toContainText("Base search AE base Standard");
  await expect(own).toContainText("from “AE base”:");
  if (shot) await page.screenshot({ path: `${shot}/2-variant.png`, fullPage: true });

  // Back on Builds: the build is priced by its own variant only.
  await page.click("button.tab:has-text('Builds')");
  const ownCard = page.locator(".inset", { hasText: "Rune and regal — Armour/Evasion" });
  await expect(ownCard).toContainText("AE 2 good");
  await expect(ownCard).not.toContainText("EV 2 good");
  await expect(ownCard).toContainText("build base search");
  const generalAgain = page.locator(".inset", { hasText: "priced by its own variant" });
  await expect(generalAgain).not.toContainText("AE 2 good");
  await expect(generalAgain).toContainText("EV 2 good");
  if (shot) await page.screenshot({ path: `${shot}/3-split.png`, fullPage: true });

  // A wish list of the build's own, copied from the craft's and edited apart.
  await heading(page, "Armour/Evasion").getByRole("button", { name: "Modifiers" }).click();
  await expect(page).toHaveURL(/\/modifiers\//);
  const aeList = page.locator("section.panel", { hasText: "Desired modifiers — Armour/Evasion" });
  await expect(aeList).toContainText("grades Rune and regal — Armour/Evasion");
  await aeList.locator("input[placeholder^='Add a modifier']").fill("evasion rating");
  await expect(page.locator(".popover__item").first()).toContainText("Evasion");
  await aeList.locator("input[placeholder^='Add a modifier']").press("Enter");
  await expect(aeList.locator("table.mods tbody tr")).toHaveCount(2);
  const craftList = page.locator("section.panel", { hasText: "Desired modifiers — Every build" });
  await expect(craftList).toContainText("1 modifier ·");
  if (shot) await page.screenshot({ path: `${shot}/4-modifiers.png`, fullPage: true });

  // A variant from a base search: named for it, under its build's heading on
  // the Variants tab, its row linking that one base and no other.
  await page.click("button.tab:has-text('Builds')");
  const aeBase = page.locator("table.tiers tbody tr", { hasText: "AE base" });
  await aeBase.getByRole("button", { name: "Variant" }).click();
  await expect(page).toHaveURL(/\/variants\//);
  const fromBase = page.locator(".lrow--open", { hasText: "AE base" });
  await expect(fromBase.locator("select").nth(1)).toHaveValue(/.+/);
  await expect(fromBase.locator(".lrow__main a", { hasText: "AE base" })).toHaveCount(1);
  const groups = page.locator("button.variant-group");
  await expect(groups).toHaveText([/Every build/, /Armour\/Evasion\s*2 variants/]);
  // Collapsing a build's heading hides its variants.
  await groups.nth(1).click();
  await expect(page.locator(".lrow", { hasText: "AE base" })).toHaveCount(0);
  if (shot) await page.screenshot({ path: `${shot}/5-base-variant.png`, fullPage: true });

  // A base search added on a variant joins its build on the Builds tab, where
  // it is priced, and becomes the base the variant starts from.
  await groups.nth(1).click();
  await fromBase.getByTitle("Add a base search link").click();
  await page.fill(
    "input[placeholder='https://…']",
    "pathofexile.com/trade2/search/poe2/Standard/r80",
  );
  await page.fill("input[placeholder='label (optional)']", "AE r80+");
  await page.keyboard.press("Enter");
  await expect(fromBase.locator("select").nth(1).locator("option:checked")).toHaveText(
    "from AE r80+",
  );
  await expect(fromBase).toContainText("Base search AE r80+ Standard");
  await page.click("button.tab:has-text('Builds')");
  await expect(
    heading(page, "Armour/Evasion").locator("xpath=following-sibling::tr", { hasText: "AE r80+" }),
  ).toContainText("base");

  expect(errors).toEqual([]);
});
