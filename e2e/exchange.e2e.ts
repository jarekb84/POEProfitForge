import { expect, test } from "@playwright/test";
import { mockPrices } from "./support";

/**
 * Buying a material without leaving the page: a toolbox row opens the
 * exchange drawer for it, the order typed as the game shows it says which
 * currency is cheapest, and the buy order is whole lots of it. The user's
 * own sheet: 1 div = 201 ex = 30 c; a Greater Exalted Orb at 1 for 17 ex,
 * 1 for 2.25 c, 14 for 1 div.
 */
test("a toolbox row opens the exchange: cheapest currency, whole-lot orders", async ({ page }) => {
  await mockPrices(page, {
    "Exalted Orb": 1 / 201,
    "Chaos Orb": 1 / 30,
    "Greater Exalted Orb": 0.07,
  });
  await page.goto("/#/crafts");
  await page.getByRole("button", { name: "Prices", exact: true }).click();
  // The anchors are always listed; a favorite is how any other material gets a row.
  const favorite = page.getByPlaceholder("Add a favorite…");
  await favorite.fill("greater exalted");
  await expect(page.locator(".popover__item").first()).toContainText("Greater Exalted Orb");
  await favorite.press("Enter");
  // A click on the row itself, not on one of its buttons.
  await page.locator(".conv tr", { hasText: "Greater Exalted Orb" }).locator("td").nth(2).click();

  const drawer = page.getByRole("complementary", { name: "Currency exchange" });
  await expect(drawer.getByText("Greater Exalted Orb", { exact: true })).toBeVisible();
  await drawer.getByLabel("Exalted Orb per Divine Orb, now").fill("201");
  await drawer.getByLabel("Chaos Orb per Divine Orb, now").fill("30");
  await drawer.getByLabel("Have, paying in Exalted Orb").fill("17");
  await drawer.getByLabel("Have, paying in Chaos Orb").fill("2.25");
  await drawer.getByLabel("Want, paying in Divine Orb").fill("14");

  // In exalts (the default unit): 17 ex; 2.25 c × 6.7 = 15.1 ex; 201/14 = 14.4 ex.
  await expect(drawer.locator("strong.gain")).toHaveText("14.4 ex");
  await expect(drawer.getByText("+18%")).toBeVisible(); // 17 ex
  await expect(drawer.getByText("+5%")).toBeVisible(); // 2.25 c
  await expect(drawer.getByText("cheapest")).toBeVisible();
  // The ratio as the game prints it, divine's included.
  await expect(drawer.locator(".xcompare__ratio").last()).toHaveText("14 : 1");

  // Work the order out in chaos: 1 for 2.25 is a batch of 4 for 9.
  await drawer
    .getByRole("group", { name: "Pay with" })
    .getByTitle(/paying in Chaos Orb/)
    .click();
  await expect(drawer.getByText("▼ order")).toHaveCount(1);
  await expect(drawer.locator(".xorder__ratio")).toHaveText("1 : 2.25");
  await expect(drawer.getByText("batch 4", { exact: true })).toBeVisible();
  await expect(drawer.getByRole("listitem").filter({ hasText: /^48\s*for\s*108$/ })).toBeVisible();

  // A coarse ratio (1.57: a batch of 100) offers nearby ones; one click takes it.
  await drawer.getByLabel("Have, paying in Chaos Orb").fill("1.57");
  await expect(drawer.getByText("batch 100", { exact: true })).toBeVisible();
  await drawer.getByTitle(/^Use 7 for 11/).click();
  await expect(drawer.getByLabel("Have, paying in Chaos Orb")).toHaveValue("11");
  await expect(drawer.getByLabel("Want, paying in Chaos Orb")).toHaveValue("7");
  await expect(drawer.getByText("batch 7", { exact: true })).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
});
