// What a repricing pass writes: a whole pass of cuts at once, a price kept, and the way back from either.
import { now } from "@/db/ids";
import { db } from "@/db/schema";
import { freeze } from "@/domain/money";
import type { PriceSnapshot } from "@/domain/snapshot";
import { withExpected } from "@/features/items/expected";
import type { Cut } from "./plan";

/** Every cut in one go, each an asking price like one typed by hand, frozen against `snapshot`. */
export async function repriceAll(cuts: readonly Cut[], snapshot: PriceSnapshot): Promise<void> {
  const at = now();
  await db.transaction("rw", db.items, async () => {
    for (const { item, to } of cuts) {
      const price = freeze(to, snapshot.rates, snapshot.id);
      await db.items
        .where("id")
        .equals(item.id)
        .modify((i) => {
          i.expected = withExpected(i.expected, { price, at });
          i.updatedAt = at;
        });
    }
  });
}

/** Looked at and left at its price: no cut is suggested for the next hours. */
export const keepPrice = (itemId: string) =>
  db.items.update(itemId, { priceKeptAt: now(), updatedAt: now() });

/** Takes back what this pass did to these items: the last price change, or the keeping. */
export async function undoPass(items: ReadonlyArray<{ id: string; done: "cut" | "kept" }>) {
  const at = now();
  await db.transaction("rw", db.items, async () => {
    for (const { id, done } of items)
      await db.items
        .where("id")
        .equals(id)
        .modify((i) => {
          if (done === "cut") i.expected = withExpected(i.expected, undefined);
          else delete i.priceKeptAt;
          i.updatedAt = at;
        });
  });
}
