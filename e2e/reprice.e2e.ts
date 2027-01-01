import { expect, type Page, test } from "@playwright/test";
import { mockPrices, pasteItem } from "./support";

/**
 * A repricing pass over the shelf: what is due and what isn't, one click for
 * the suggested price, a price typed in another currency, one kept, a whole
 * tab at once, and the way back from each; an item nobody priced is named
 * and priced on the spot. Nothing leaves its tile in a narrow window. And
 * the rounds: what is due now, when the next ones are, from any page.
 */

const RATES = { "Exalted Orb": 1 / 400, "Chaos Orb": 1 / 20 };

const ring = (name: string, kind = "Rings", base = "Gold Ring") => `Item Class: ${kind}
Rarity: Rare
${name}
${base}
--------
Item Level: 82
--------
{ Prefix Modifier "Rotund" (Tier: 2) — Life }
+92(85-99) to maximum Life
`;

async function seed(page: Page) {
  await page.evaluate(
    async (texts) => {
      const schemaModule = "/src/db/schema.ts";
      const parseModule = "/src/domain/item-text/parse.ts";
      const { db } = await import(/* @vite-ignore */ schemaModule);
      const { parseItemText } = await import(/* @vite-ignore */ parseModule);
      const snap = (await db.snapshots.toArray())[0];
      const ago = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();
      const shared = { createdAt: ago(99), updatedAt: ago(99) };
      const lists = { links: [], desiredMods: [], outcomeTiers: [] };
      await db.crafts.add({ id: "c", name: "Rings", archived: false, ...lists, ...shared });
      await db.variants.add({
        id: "v",
        craftId: "c",
        name: "Life",
        baseLinks: [],
        standard: [],
        situational: [],
        archived: false,
        ...shared,
      });
      await db.batches.add({
        id: "b",
        craftId: "c",
        variantId: "v",
        league: snap.league,
        number: 7,
        stage: "done",
        createdAt: ago(99),
      });
      await db.items.bulkAdd(
        texts.map(([text, divines, hours], i) => ({
          id: `i${i}`,
          batchId: "b",
          variantId: "v",
          craftId: "c",
          status: "crafted",
          base: parseItemText(text),
          result: parseItemText(text),
          acquiredAt: ago(hours + 1),
          resultCapturedAt: ago(hours),
          applications: [],
          expected:
            divines > 0
              ? [
                  {
                    at: ago(hours),
                    price: {
                      amount: divines,
                      currency: "Divine Orb",
                      divine: divines,
                      snapshotId: snap.id,
                    },
                  },
                ]
              : undefined,
          ...shared,
        })),
      );
    },
    [
      [ring("Doom Loop"), 50, 24.5],
      [ring("Apocalypse Whorl"), 50, 1],
      [ring("Brood Coil"), 10, 24.5],
      [ring("Gale Turn"), 15, 24.5],
      [ring("Storm Hold"), 0, 2],
      [ring("Skull Grip", "Gloves", "Ornate Gauntlets"), 10, 24.5],
    ] as Array<[string, number, number]>,
  );
}

test("a repricing pass: suggested, typed, kept, all at once, and undone", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await mockPrices(page, RATES);
  // An afternoon: rounds are planned around the time of day.
  const now = new Date();
  now.setHours(16, 25, 0, 0);
  await page.clock.setFixedTime(now);
  await page.goto("/");
  await expect(page.locator("body")).toContainText("400");
  await seed(page);
  await page.goto("/#/inventory");

  const count = page.locator("button.tab", { hasText: "Reprice" }).locator(".tab__count");
  const tile = (name: string) => page.locator(".tile-item", { hasText: name });
  const cut = (name: string) => tile(name).locator(".tile-item__cut");
  const price = (name: string) => tile(name).locator(".tile-item__price");
  await expect(count).toHaveText("4");
  // A tab per kind, the fullest open; its columns cheap to dear, names in order.
  await expect(page.locator(".kinds__tab")).toHaveText(["Rings 3 of 4", "Gloves 1 of 1"]);
  await expect(page.locator(".shelf__head")).toHaveText(["10–30", "50"]);
  await expect(page.locator(".tile-item__name")).toHaveText([
    "Brood Coil",
    "Apocalypse Whorl",
    "Gale Turn",
    "Doom Loop",
  ]);

  // A day on, by the middle of the wait until 11: 50 goes for 35.3, 10 for 5.4. An hour old isn't due.
  await expect(cut("Doom Loop")).toHaveText("35");
  await expect(cut("Brood Coil")).toHaveText("5");
  await expect(tile("Apocalypse Whorl")).toContainText("11 PM");

  // One click records it; the tile stays where it was, with the way back on it.
  await cut("Doom Loop").click();
  await expect(price("Doom Loop")).toContainText("35");
  await expect(count).toHaveText("3");
  await expect(page.locator(".shelf__head")).toHaveText(["10–30", "50"]);
  await tile("Doom Loop").getByRole("button", { name: "Undo" }).click();
  await expect(cut("Doom Loop")).toHaveText("35");

  // Another price than suggested, in chaos, by its letter.
  await price("Brood Coil").click();
  await page.keyboard.type("90c");
  await page.keyboard.press("Enter");
  await expect(price("Brood Coil")).toContainText("90");
  await expect(count).toHaveText("3");

  // Kept at its price: no longer due, its price as it was.
  await tile("Gale Turn").hover();
  await tile("Gale Turn").getByRole("button", { name: "keep" }).click();
  await expect(price("Gale Turn")).toContainText("15");
  await expect(count).toHaveText("2");
  await tile("Gale Turn").getByRole("button", { name: "Undo" }).click();

  // What is left of the rings, in one click, and all of the pass back in two.
  await page.getByRole("button", { name: "Set all 2" }).click();
  await expect(price("Doom Loop")).toContainText("35");
  await expect(price("Gale Turn")).toContainText("8");
  await expect(count).toHaveText("1");
  await page.getByRole("button", { name: "Undo 3" }).click();
  await page.getByRole("button", { name: "Undo 3?" }).click();
  await expect(count).toHaveText("4");
  await expect(price("Brood Coil")).toContainText("10");

  // On any page the toolbox says so: the first of two rounds is now, its prices to last until bed.
  await page.goto("/#/summary");
  await page.getByRole("button", { name: "Reprice", exact: true }).click();
  const toolbox = page.locator(".toolbox");
  await expect(toolbox).toContainText("4 prices, to last until 11 PM");
  await expect(toolbox.locator(".rounds__list tr").first()).toContainText("before bed");
  await toolbox.getByRole("link", { name: "Go to them" }).click();
  await expect(page.locator(".round")).toContainText("Reprice now 4 prices");

  // Without a price it can't be on the shelf: it is named above, and priced there.
  const unpriced = page.locator(".unpriced");
  await expect(unpriced).toContainText("1 finished item without a price");
  await unpriced.locator("[data-projected-cell='Divine Orb']").fill("50");
  await page.keyboard.press("Enter");
  await expect(price("Storm Hold")).toContainText("50");
  await expect(unpriced).toHaveCount(0);

  // Copied in the game and pasted: its tab opens, its tile marked.
  await pasteItem(page, ring("Skull Grip", "Gloves", "Ornate Gauntlets"));
  await expect(tile("Skull Grip")).toHaveClass(/tile-item--found/);

  // Beside the toolbox in a narrow window every control stays in its tile.
  await page.setViewportSize({ width: 1060, height: 900 });
  await page.getByRole("button", { name: "Prices", exact: true }).click();
  await expect(page.locator(".toolbox")).toBeVisible();
  const sticksOut = () =>
    page.locator(".tile-item button").evaluateAll(
      (all) =>
        all.filter((e) => {
          const box = e.closest(".tile-item") as HTMLElement;
          return e.getBoundingClientRect().right > box.getBoundingClientRect().right;
        }).length,
    );
  await expect.poll(sticksOut).toBe(0);

  // All of it cut: nothing is left for now, and the next round says when.
  await page.setViewportSize({ width: 1400, height: 1000 });
  await cut("Skull Grip").click();
  await page.locator(".kinds__tab", { hasText: "Rings" }).click();
  await page.getByRole("button", { name: "Set all 3" }).click();
  await expect(count).toHaveCount(0);
  await expect(page.locator(".round")).toContainText("Next round 11 PM");
  await expect(tile("Doom Loop")).toContainText("−30%");

  // The name opens the item in full.
  await page.locator(".kinds__tab", { hasText: "Rings" }).click();
  await page.locator(".tile-item__name", { hasText: "Doom Loop" }).click();
  await expect(page).toHaveURL(/#\/inventory\/unsold$/);
  await expect(page.locator(".lrow", { hasText: "Doom Loop" })).toHaveClass(/lrow--open/);

  expect(errors, "no page errors").toEqual([]);
});
