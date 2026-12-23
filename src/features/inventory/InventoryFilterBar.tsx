// The inventory's filter selects: craft, then its variant and batch, and score buckets; each offers only what the tab holds.
import { useMemo } from "react";
import type { Batch } from "@/domain/batch";
import type { Craft, Variant } from "@/domain/craft";
import { MultiSelect } from "@/ui/MultiSelect";
import { type FilterChoices, type InventoryFilters, scoreLabel } from "./inventoryFilters";

/** "Boots · 12" */
const withCount = (name: string, n: number | undefined) => (n ? `${name} · ${n}` : name);

export function InventoryFilterBar({
  filters,
  onChange,
  choices,
  crafts,
  variants,
  batches,
  allLeagues,
}: {
  filters: InventoryFilters;
  onChange: (f: InventoryFilters) => void;
  choices: FilterChoices;
  crafts: Craft[];
  variants: Variant[];
  batches: Batch[];
  /** Batch numbers repeat across leagues: name the league. */
  allLeagues: boolean;
}) {
  // What the tab holds, plus whatever is chosen (it may hold nothing here, after a tab switch).
  const offered = (id: string, counts: Map<string, number>, chosen: string) =>
    counts.has(id) || id === chosen;
  const scoreOptions = useMemo(() => {
    const options = choices.scores.map((s) => ({ ...s, hint: String(s.count) }));
    for (const key of filters.scores)
      if (!options.some((o) => o.key === key))
        options.push({ key, label: scoreLabel(key), count: 0, hint: "0" });
    return options;
  }, [choices.scores, filters.scores]);

  return (
    <>
      <select
        className="input"
        value={filters.craft}
        onChange={(e) => onChange({ ...filters, craft: e.target.value, variant: "", batch: "" })}
      >
        <option value="">All crafts</option>
        {crafts
          .filter((c) => offered(c.id, choices.crafts, filters.craft))
          .map((c) => (
            <option key={c.id} value={c.id}>
              {withCount(c.name, choices.crafts.get(c.id))}
            </option>
          ))}
      </select>
      {filters.craft && (
        <select
          className="input"
          value={filters.variant}
          onChange={(e) => onChange({ ...filters, variant: e.target.value, batch: "" })}
        >
          <option value="">All variants</option>
          {variants
            .filter((v) => v.craftId === filters.craft)
            .filter((v) => offered(v.id, choices.variants, filters.variant))
            .map((v) => (
              <option key={v.id} value={v.id}>
                {withCount(v.name, choices.variants.get(v.id))}
              </option>
            ))}
        </select>
      )}
      {filters.craft && (
        <select
          className="input"
          value={filters.batch}
          onChange={(e) => onChange({ ...filters, batch: e.target.value })}
        >
          <option value="">All batches</option>
          {batches
            .filter((b) => b.craftId === filters.craft)
            .filter((b) => offered(b.id, choices.batches, filters.batch))
            .map((b) => (
              <option key={b.id} value={b.id}>
                {withCount(
                  `#${b.number}${b.label ? ` ${b.label}` : ""}${allLeagues ? ` · ${b.league}` : ""}`,
                  choices.batches.get(b.id),
                )}
              </option>
            ))}
        </select>
      )}
      <MultiSelect
        options={scoreOptions}
        value={filters.scores}
        onChange={(scores) => onChange({ ...filters, scores })}
        none="Any score"
        noun="scores"
        title="Grade score, in buckets of 100. Pick several to see them together."
      />
    </>
  );
}
