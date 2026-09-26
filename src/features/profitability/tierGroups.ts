/**
 * Outcome tiers under their optional headings: ungrouped tiers first (no
 * heading), then each group in its order with its tiers in theirs. A tier
 * pointing at a group that no longer exists counts as ungrouped.
 */
import type { OutcomeTier, OutcomeTierGroup } from "@/domain/entities";

export interface TierSection<T> {
  group?: OutcomeTierGroup;
  rows: T[];
}

export function tierSections<T>(
  rows: T[],
  tierOf: (row: T) => OutcomeTier,
  groups: OutcomeTierGroup[] = [],
): TierSection<T>[] {
  const known = new Set(groups.map((g) => g.id));
  const byGroup = new Map<string | undefined, T[]>();
  for (const row of rows) {
    const g = tierOf(row).groupId;
    const key = g && known.has(g) ? g : undefined;
    const list = byGroup.get(key);
    if (list) list.push(row);
    else byGroup.set(key, [row]);
  }
  const ungrouped = byGroup.get(undefined);
  return [
    ...(ungrouped ? [{ rows: ungrouped }] : []),
    ...groups.map((group) => ({ group, rows: byGroup.get(group.id) ?? [] })),
  ];
}
