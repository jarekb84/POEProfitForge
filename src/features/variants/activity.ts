/**
 * Which of a craft's variants is being worked on (the one holding the
 * newest open batch), and the variants ordered by how much each was used.
 * Pure.
 */
import type { Batch } from "@/domain/batch";
import type { Variant } from "@/domain/craft";

/** The variant of the newest batch still open, if any is. */
export function workingVariantId(batches: Iterable<Batch>): string | undefined {
  let newest: Batch | undefined;
  for (const b of batches) {
    if (b.stage !== "done" && (!newest || b.createdAt > newest.createdAt)) newest = b;
  }
  return newest?.variantId;
}

/** Most batches first, open or closed; a tie goes to the one used last; none keep their order. */
export function byBatchCount(rows: readonly Variant[], batches: Iterable<Batch>): Variant[] {
  const count = new Map<string, number>();
  const last = new Map<string, string>();
  for (const b of batches) {
    count.set(b.variantId, (count.get(b.variantId) ?? 0) + 1);
    if (b.createdAt > (last.get(b.variantId) ?? "")) last.set(b.variantId, b.createdAt);
  }
  return [...rows].sort(
    (a, b) =>
      (count.get(b.id) ?? 0) - (count.get(a.id) ?? 0) ||
      (last.get(b.id) ?? "").localeCompare(last.get(a.id) ?? ""),
  );
}
