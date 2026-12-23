/**
 * Item mutations. Every money figure written here is frozen against a
 * snapshot at write time (see domain/money.ts) and never recomputed.
 */
import { useLiveQuery } from "dexie-react-hooks";
import { newId, now } from "@/db/ids";
import { sharedLiveQuery, useSharedQuery } from "@/db/live";
import { db } from "@/db/schema";
import type { Item, MaterialApplication, PriceBasis } from "@/domain/batch";
import type { MaterialPlanEntry } from "@/domain/craft";
import type { GradeResult } from "@/domain/grade";
import { itemStatus } from "@/domain/item";
import type { ParsedItem } from "@/domain/item-text/types";
import type { MustHave } from "@/domain/market";
import { type CurrencyName, freeze, type Money, rateOf } from "@/domain/money";
import type { PriceSnapshot } from "@/domain/snapshot";
import { withExpected } from "./expected";

export async function addBaseItem(input: {
  batchId: string;
  variantId: string;
  craftId: string;
  base: ParsedItem;
  price?: Money;
  snapshot?: PriceSnapshot;
}): Promise<Item> {
  const ts = now();
  const item: Item = {
    id: newId(),
    batchId: input.batchId,
    variantId: input.variantId,
    craftId: input.craftId,
    status: "base",
    base: input.base,
    acquiredAt: ts,
    applications: [],
    createdAt: ts,
    updatedAt: ts,
  };
  // A listed price whose currency has no rate stays unfrozen: the cell shows it for editing.
  if (
    input.price &&
    input.price.amount > 0 &&
    input.snapshot &&
    rateOf(input.snapshot.rates, input.price.currency) !== undefined
  ) {
    item.basePrice = freeze(input.price, input.snapshot.rates, input.snapshot.id);
  }
  await db.items.add(item);
  return item;
}

export async function setBasePrice(
  itemId: string,
  price: Money,
  snapshot: PriceSnapshot,
): Promise<void> {
  const basePrice = price.amount > 0 ? freeze(price, snapshot.rates, snapshot.id) : undefined;
  await db.items.update(itemId, { basePrice, updatedAt: now() });
}

function makeApplication(
  currency: CurrencyName,
  qty: number,
  snapshot: PriceSnapshot,
): MaterialApplication {
  const rate = rateOf(snapshot.rates, currency);
  if (rate === undefined) throw new Error(`No price for ${currency} in the craft-time snapshot.`);
  return {
    id: newId(),
    currency,
    qty,
    divineEach: rate,
    snapshotId: snapshot.id,
    appliedAt: now(),
  };
}

/** Clicks on one material closer together than this are one application: tapping three times is "three of these". */
const BURST_MS = 1000;

/**
 * One click on a row: apply `qty` of a material to one item at today's
 * opportunity cost. Part of a burst of clicks, it adds to the application the
 * burst began; never to one frozen at other prices.
 */
export async function applyMaterial(
  itemId: string,
  currency: CurrencyName,
  qty: number,
  snapshot: PriceSnapshot,
): Promise<void> {
  const app = makeApplication(currency, qty, snapshot);
  await db.transaction("rw", db.items, async () => {
    const item = await db.items.get(itemId);
    if (!item) return;
    const i = item.applications.findLastIndex((a) => a.currency === currency);
    const last = item.applications[i];
    const burst =
      last?.snapshotId === app.snapshotId &&
      Date.parse(app.appliedAt) - Date.parse(last.appliedAt) <= BURST_MS;
    const applications = burst
      ? item.applications.with(i, {
          ...last,
          qty: last.qty + qty,
          appliedAt: app.appliedAt,
        })
      : [...item.applications, app];
    await db.items.update(itemId, { applications, updatedAt: now() });
  });
}

/** The single most important interaction: the whole plan onto every item, one action. */
export async function applyPlanToItems(
  itemIds: string[],
  plan: MaterialPlanEntry[],
  snapshot: PriceSnapshot,
): Promise<number> {
  const entries = plan.filter((p) => p.qty > 0);
  if (entries.length === 0 || itemIds.length === 0) return 0;
  // Validate rates once before touching anything.
  for (const e of entries) makeApplication(e.currency, e.qty, snapshot);
  let touched = 0;
  await db.transaction("rw", db.items, async () => {
    for (const id of itemIds) {
      const item = await db.items.get(id);
      if (!item) continue;
      const apps = entries.map((e) => makeApplication(e.currency, e.qty, snapshot));
      await db.items.update(id, {
        applications: [...item.applications, ...apps],
        updatedAt: now(),
      });
      touched++;
    }
  });
  return touched;
}

export async function removeApplication(itemId: string, applicationId: string): Promise<void> {
  await db.transaction("rw", db.items, async () => {
    const item = await db.items.get(itemId);
    if (!item) return;
    await db.items.update(itemId, {
      applications: item.applications.filter((a) => a.id !== applicationId),
      updatedAt: now(),
    });
  });
}

/**
 * The × on a row's material: takes back `qty` units, newest application of
 * that currency first, whatever quantity each was applied in. Their frozen
 * per-unit prices are kept; an application that reaches zero goes.
 */
export async function removeUnits(
  itemId: string,
  currency: CurrencyName,
  qty: number,
): Promise<void> {
  await db.transaction("rw", db.items, async () => {
    const item = await db.items.get(itemId);
    if (!item) return;
    let left = qty;
    const applications = item.applications
      .toReversed()
      .flatMap((a) => {
        const taken = a.currency === currency ? Math.min(left, a.qty) : 0;
        left -= taken;
        return a.qty > taken ? [{ ...a, qty: a.qty - taken }] : [];
      })
      .toReversed();
    await db.items.update(itemId, { applications, updatedAt: now() });
  });
}

export async function captureResult(
  itemId: string,
  result: ParsedItem,
  grade: GradeResult | undefined,
): Promise<void> {
  await db.transaction("rw", db.items, async () => {
    const item = await db.items.get(itemId);
    if (!item) return;
    // A re-paste keeps what it replaces, so removed modifiers stay visible.
    // The same text pasted twice is not a new version.
    const history = [...(item.resultHistory ?? [])];
    if (item.result && item.result.raw.trim() !== result.raw.trim()) {
      history.push({
        parsed: item.result,
        capturedAt: item.resultCapturedAt ?? item.updatedAt,
        grade: item.grade,
      });
    }
    const next = {
      ...item,
      result,
      resultCapturedAt: now(),
      grade,
      resultHistory: history,
      updatedAt: now(),
    };
    await db.items.update(itemId, { ...next, status: itemStatus(next) });
  });
}

/**
 * Takes one capture out of the item's history: a paste that landed on the
 * wrong item, or a stray one. Removing the newest puts the one before it
 * back as the result, with the grade it had; removing the only one leaves
 * the base uncrafted. `capturedAt` names the capture, as the history lists it.
 */
export async function removeCapture(itemId: string, capturedAt: string): Promise<void> {
  await db.transaction("rw", db.items, async () => {
    const item = await db.items.get(itemId);
    if (!item?.result) return;
    const history = item.resultHistory ?? [];
    const current = item.resultCapturedAt ?? item.updatedAt;
    let next: Item;
    if (capturedAt === current) {
      const previous = history.at(-1);
      next = {
        ...item,
        result: previous?.parsed,
        resultCapturedAt: previous?.capturedAt,
        grade: previous?.grade,
        resultHistory: history.slice(0, -1),
      };
    } else {
      const kept = history.filter((c) => c.capturedAt !== capturedAt);
      if (kept.length === history.length) return;
      next = { ...item, resultHistory: kept };
    }
    await db.items.put({ ...next, status: itemStatus(next), updatedAt: now() });
  });
}

export async function setGrade(itemId: string, grade: GradeResult | undefined): Promise<void> {
  await db.items.update(itemId, { grade, updatedAt: now() });
}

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

/**
 * Sets what the item is expected to sell for, frozen against `snapshot`
 * (the newest), or takes the latest one back (`undefined`). The history
 * rules are `withExpected`'s. `basis` is what the app suggested then, and why.
 */
export async function setExpectedPrice(
  itemId: string,
  price: Money | undefined,
  snapshot: PriceSnapshot,
  basis?: PriceBasis,
): Promise<void> {
  await db.transaction("rw", db.items, async () => {
    const item = await db.items.get(itemId);
    if (!item) return;
    const at = now();
    const next = price && {
      price: freeze(price, snapshot.rates, snapshot.id),
      at,
      ...(basis && { basis }),
    };
    const expected = withExpected(item.expected, next);
    if (expected === item.expected) return;
    await db.items.update(itemId, { expected, updatedAt: at });
  });
}

/** What listings must have to compete with it for one build; `undefined` goes back to the build's pairs. */
export async function setMustHaves(
  itemId: string,
  buildId: string,
  mustHaves: MustHave[] | undefined,
): Promise<void> {
  await db.transaction("rw", db.items, async () => {
    const item = await db.items.get(itemId);
    if (!item) return;
    const { [buildId]: _, ...others } = item.mustHaves ?? {};
    const next = mustHaves ? { ...others, [buildId]: mustHaves } : others;
    await db.items.update(itemId, {
      mustHaves: Object.keys(next).length > 0 ? next : undefined,
      updatedAt: now(),
    });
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

/**
 * Vendored for gold: the item leaves the crafting and selling lists but its
 * base and material costs stay in the batch as a loss. As cheap to undo as
 * to do.
 */
export async function scrapItem(itemId: string): Promise<void> {
  await db.transaction("rw", db.items, async () => {
    const item = await db.items.get(itemId);
    if (!item || item.sale) return;
    const next = { ...item, scrapped: { at: now() } };
    await db.items.update(itemId, {
      scrapped: next.scrapped,
      status: itemStatus(next),
      updatedAt: now(),
    });
  });
}

export async function unscrapItem(itemId: string): Promise<void> {
  await db.transaction("rw", db.items, async () => {
    const item = await db.items.get(itemId);
    if (!item) return;
    const next = { ...item, scrapped: undefined };
    await db.items.update(itemId, {
      scrapped: undefined,
      status: itemStatus(next),
      updatedAt: now(),
    });
  });
}

export async function deleteItem(itemId: string): Promise<void> {
  await db.items.delete(itemId);
}

export function useItemsInBatch(batchId: string | undefined): Item[] | undefined {
  return useLiveQuery(
    () => (batchId ? db.items.where("batchId").equals(batchId).sortBy("createdAt") : []),
    [batchId],
  );
}

export function useItemsForCraft(craftId: string | undefined): Item[] | undefined {
  return useLiveQuery(
    () => (craftId ? db.items.where("craftId").equals(craftId).toArray() : []),
    [craftId],
  );
}

const allItems = sharedLiveQuery(() => db.items.toArray());

/** Every item, shared and kept warm: the crafts list, inventory and summary all start from it. */
export function useAllItems(): Item[] | undefined {
  return useSharedQuery(allItems);
}
