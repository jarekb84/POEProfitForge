/**
 * What a sale writes: the price frozen at the moment of the sale, and when it
 * was. Everything else an item records is in item.repo.ts.
 */
import { now } from "@/db/ids";
import { db } from "@/db/schema";
import { itemStatus } from "@/domain/item";
import { freeze, type Money } from "@/domain/money";
import type { PriceSnapshot } from "@/domain/snapshot";

export async function recordSale(
  itemId: string,
  price: Money,
  snapshot: PriceSnapshot,
): Promise<void> {
  const frozen = freeze(price, snapshot.rates, snapshot.id);
  await db.items.update(itemId, {
    sale: { price: frozen, soldAt: now() },
    scrapped: undefined,
    status: "sold",
    updatedAt: now(),
  });
}

export async function undoSale(itemId: string): Promise<void> {
  await db.transaction("rw", db.items, async () => {
    const item = await db.items.get(itemId);
    if (!item) return;
    const next = { ...item, sale: undefined };
    await db.items.update(itemId, { sale: undefined, status: itemStatus(next), updatedAt: now() });
  });
}
