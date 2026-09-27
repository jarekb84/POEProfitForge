import { expect, type Page, test } from "@playwright/test";
import { mockPrices } from "./support";

/**
 * A variant's hit estimate as the user keeps it: a chance, what a hit is,
 * and the Craft of Exile simulation it came from — edited on the Variants
 * tab or on the "still profitable?" card, whichever is open. The simulation
 * must copy back out exactly as it was pasted in, or the simulator won't
 * take it.
 */

const shot = process.env.ODDS_SHOTS;
// Shaped like a real export (4-space indents, nested steps), kept short.
const SIMULATION = JSON.stringify(
  {
    game: "poe2",
    name: null,
    steps: [
      { id: "a", index: 1, action: ["legacy", 2, 11, 14], omens: null },
      { id: "b", index: 2, action: ["legacy", 2, 20, 22], omens: ["OmenOnExaltAddTwoMods"] },
    ],
    startItem: { i: "Metadata/Items/Armours/Boots/FourBootsInt6Endgame", r: "magic" },
    lastModified: 1790530310060,
  },
  null,
  4,
);

/** Ctrl+V into whatever has focus, as the browser delivers it. */
async function paste(page: Page, text: string) {
  await page.evaluate((t) => {
    const dt = new DataTransfer();
    dt.setData("text/plain", t);
    (document.activeElement ?? document.body).dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  }, text);
}

test("a hit chance says what it is a chance of, and keeps its simulation", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await mockPrices(page, { "Regal Orb": 0.5 });
  await page.goto("/");

  await page.fill("input[placeholder^='New craft']", "MS boots");
  await page.keyboard.press("Enter");
  await page.click("button.tab:has-text('Variants')");
  await page.fill("input[placeholder^='New variant']", "30% MS base");
  await page.keyboard.press("Enter");
  const addMaterial = page.locator("input[placeholder='Add material…']").first();
  await addMaterial.fill("regal orb");
  await expect(page.locator(".popover__item").first()).toContainText("Regal Orb");
  await addMaterial.press("Enter");

  // On the Variants tab: chance, then what a hit is, then the simulation — pasted, not typed.
  const row = page.locator(".lrow--open", { hasText: "30% MS base" });
  await row.locator("input[placeholder='100']").fill("25");
  await page.keyboard.press("Enter");
  await row.getByText("What's a hit?").click();
  await page.keyboard.type("30% MS + 4 good affixes");
  await page.keyboard.press("Enter");
  await row.getByRole("button", { name: "Simulation" }).click();
  await expect(page.locator("textarea.sim__paste")).toBeFocused();
  await paste(page, SIMULATION);
  await expect(page.locator("textarea.sim__paste")).toHaveCount(0);
  await expect(row.getByRole("button", { name: "Update" })).toBeVisible();
  await expect(row.locator(".hit-target")).toHaveText("30% MS + 4 good affixes");
  // 0.5 div an attempt, one in four hits: 2 div a hit.
  await expect(row.locator(".lrow__main")).toContainText("/ hit");
  if (shot) await page.screenshot({ path: `${shot}/1-variant.png`, fullPage: true });

  // On the card: the target stands next to the chance, and both edit in place.
  await page.click("button.tab:has-text('Builds')");
  const card = page.locator(".inset", { hasText: "30% MS base" });
  await expect(card.locator(".hit-target")).toHaveText("30% MS + 4 good affixes");
  await expect(card).toContainText("4.0 attempts per hit");
  await card.locator("input[placeholder='100']").fill("50");
  await page.keyboard.press("Enter");
  await expect(card).toContainText("2.0 attempts per hit");
  if (shot) await page.screenshot({ path: `${shot}/2-card.png`, fullPage: true });

  // Copied out as pasted in, ready for the simulator (Windows' clipboard reads back CRLF).
  await card.getByRole("button", { name: "Copy simulation" }).click();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied.replace(/\r\n/g, "\n")).toBe(SIMULATION);
  await card.getByRole("button", { name: "View" }).click();
  await expect(card.locator("pre.sim__raw")).toContainText("OmenOnExaltAddTwoMods");
  await expect(card.locator(".sim__pop")).toContainText("2 steps from a magic base");

  expect(errors).toEqual([]);
});
