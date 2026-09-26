import { expect, test } from "@playwright/test";
import { mockPrices } from "./support";

/**
 * Outcome tiers under a group heading, and market depth: a new tier is
 * named, linked, counted and priced in one keyboard pass; an existing one
 * re-checks its count and price from fields already on its row.
 */

test("group tiers; record listings and price in one pass, re-check on the row", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await mockPrices(page);
  await page.goto("/");

  await page.fill("input[placeholder^='New craft']", "Tier craft");
  await page.keyboard.press("Enter");
  await page.click("button.tab:has-text('Still profitable')");
  // The startup snapshot must exist before a price can freeze against it.
  await expect(page.locator("body")).toContainText("just now");

  await page.getByRole("button", { name: "Group", exact: true }).click();
  await expect(page.locator("input[placeholder^='Group name']")).toBeFocused();
  await page.keyboard.type("Armour base");
  await page.keyboard.press("Enter");
  const heading = page.locator("tr.tiers__group");
  const tierName = page.locator("input[placeholder^='Tier name']");
  await expect(heading).toContainText("Armour base");

  // Name → Tab → link → Tab → listed → Tab → price → Enter.
  await heading.getByRole("button", { name: "Tier", exact: true }).click();
  await expect(tierName).toBeFocused();
  await page.keyboard.type("3 good mods");
  await page.keyboard.press("Tab");
  await page.keyboard.type("https://www.pathofexile.com/trade2/search/poe2/Standard/abc");
  await page.keyboard.press("Tab");
  await page.keyboard.type("1,234");
  await page.keyboard.press("Tab");
  await page.keyboard.type("3");
  await page.keyboard.press("Enter");
  const three = page.locator("table.tiers tr", { hasText: "3 good mods" });
  await expect(three).toContainText("1,234");
  await expect(three).not.toContainText("never");

  // Name only, then re-check from the row: count, Tab, price, Enter.
  await heading.getByRole("button", { name: "Tier", exact: true }).click();
  await expect(tierName).toBeFocused();
  await page.keyboard.type("4 good mods");
  await page.keyboard.press("Enter");
  const four = page.locator("table.tiers tr", { hasText: "4 good mods" });
  await expect(four).toContainText("never");
  await four.locator("input[placeholder='listed']").fill("56");
  await page.keyboard.press("Tab");
  await page.keyboard.type("2");
  await page.keyboard.press("Enter");
  await expect(four).toContainText("56");
  await expect(four).not.toContainText("never");

  // A base search: … → price → Tab past the currency → Tab → Space marks it, Enter saves.
  await heading.getByRole("button", { name: "Tier", exact: true }).click();
  await expect(tierName).toBeFocused();
  await page.keyboard.type("Armour base search");
  for (let i = 0; i < 3; i++) await page.keyboard.press("Tab");
  await page.keyboard.type("1");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(page.locator("input[type='checkbox']:focus")).toHaveCount(1);
  await page.keyboard.press("Space");
  await page.keyboard.press("Enter");
  const baseRow = page.locator("table.tiers tr", { hasText: "Armour base search" });
  await expect(baseRow.locator(".pill", { hasText: "base" })).toBeVisible();

  // All three sit under the heading: the heading's tbody holds them.
  await expect(heading.locator("xpath=..").locator("tr")).toHaveCount(4);

  expect(errors).toEqual([]);
});
