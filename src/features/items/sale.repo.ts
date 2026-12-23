/**
 * What a sale writes: the price frozen at the moment of the sale, and when it
 * was; typed in, or off the trade site's history. Everything else an item records is in item.repo.ts.
 */
import { now } from "@/db/ids";
import { db } from "@/db/schema";
import type { Item } from "@/domain/batch";
import { itemStatus } from "@/domain/item";
import { freeze, type Money } from "@/domain/money";
import type { PriceSnapshot } from "@/domain/snapshot";
import { nearestSnapshot, snapshotsIn } from "@/features/prices/snapshot.repo";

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

/** An item as it was before an import touched it, and the sale time the import gave it. */
export interface ImportedSale {
  itemId: string;
  before: Pick<Item, "sale" | "scrapped">;
  soldAt: string;
}

/**
 * Sales off the trade site's history, each with the item it was. One recorded
 * here at that price keeps its frozen figure and takes only the site's time;
 * anything else is frozen at the prices nearest the moment it sold. A sale in
 * a currency without a rate is left out: compare the count.
 */
export async function importSales(
  matches: ReadonlyArray<{ itemId: string; price: Money; soldAt: string }>,
  league: string,
): Promise<ImportedSale[]> {
  const snapshots = await snapshotsIn(league);
  return db.transaction("rw", db.items, async () => {
    const done: ImportedSale[] = [];
    for (const { itemId, price, soldAt } of matches) {
      const item = await db.items.get(itemId);
      if (!item) continue;
      const old = item.sale?.price;
      const snapshot = nearestSnapshot(snapshots, soldAt, price.currency);
      const frozen =
        old && old.amount === price.amount && old.currency === price.currency
          ? old
          : snapshot && freeze(price, snapshot.rates, snapshot.id);
      if (!frozen) continue;
      await db.items.update(itemId, {
        sale: { price: frozen, soldAt, exact: true },
        scrapped: undefined,
        status: "sold",
        updatedAt: now(),
      });
      done.push({ itemId, before: { sale: item.sale, scrapped: item.scrapped }, soldAt });
    }
    return done;
  });
}

/** Puts back what an import changed, except where the sale has been changed again since. */
export async function undoImport(done: readonly ImportedSale[]): Promise<void> {
  await db.transaction("rw", db.items, async () => {
    for (const { itemId, before, soldAt } of done) {
      const item = await db.items.get(itemId);
      if (!item?.sale?.exact || item.sale.soldAt !== soldAt) continue;
      const { sale, scrapped } = before;
      const status = itemStatus({ ...item, sale, scrapped });
      await db.items.update(itemId, { sale, scrapped, status, updatedAt: now() });
    }
  });
}
