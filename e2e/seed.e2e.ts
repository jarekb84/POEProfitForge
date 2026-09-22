import { expect, type Page, test } from "@playwright/test";

/**
 * Seeding the wish list from an item class and its attribute flavour, in the
 * real app: the two selects come from the vendored mod pool loaded at
 * startup, and Seed fills the table with that flavour's families.
 */

async function mockPrices(page: Page) {
  await page.route("**/proxy/ninja/**", async (route) => {
    const url = route.request().url();
    if (url.includes("index-state")) {
      return route.fulfill({ json: { economyLeagues: [{ name: "Standard", hardcore: false }] } });
    }
    return route.fulfill({ json: { lines: [], items: [] } });
  });
}

test("seed from an item class and attribute flavour", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await mockPrices(page);
  await page.goto("/");

  await page.fill("input[placeholder^='New craft']", "Seed craft");
  await page.keyboard.press("Enter");
  await page.click("button.tab:has-text('Research')");

  const seedRow = page.locator(".row", { hasText: "Seed from base" }).last();
  const classPick = seedRow.locator("select").first();
  // The pool loads in the background at startup; the class list arrives with it.
  await expect(classPick).toBeEnabled({ timeout: 15_000 });
  await classPick.selectOption("Helmet");

  // A helmet has attribute flavours, so the second select appears.
  const flavour = seedRow.locator("select").nth(1);
  await expect(flavour).toBeVisible();
  await flavour.selectOption({ label: "Intelligence" });

  await seedRow.locator("button:has-text('Seed')").click();
  const modRows = page.locator("table.mods tbody tr");
  await expect(modRows.first()).toBeVisible();
  const intCount = await modRows.count();
  expect(intCount).toBeGreaterThan(10);
  // An int helmet rolls energy shield and never armour.
  await expect(page.locator("table.mods")).toContainText("maximum Energy Shield");
  await expect(page.locator("table.mods")).not.toContainText("# to Armour");

  // A ring has no attribute split: one select, and seeding adds ring families.
  await classPick.selectOption("Ring");
  await expect(seedRow.locator("select")).toHaveCount(1);
  await seedRow.locator("button:has-text('Seed')").click();
  await expect(modRows).not.toHaveCount(intCount);
  await expect(page.locator("table.mods")).toContainText("to Lightning Resistance");

  expect(errors).toEqual([]);
});
