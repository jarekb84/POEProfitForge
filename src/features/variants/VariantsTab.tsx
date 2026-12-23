// The Variants tab: every way of executing the craft, grouped by the build it crafts for.
import { useEffect, useRef, useState } from "react";
import type { Batch } from "@/domain/batch";
import type { Craft, Variant } from "@/domain/craft";
import { type BuildSection, buildSections } from "@/features/builds/buildSections";
import { SETTING_KEYS, setSetting, useSetting } from "@/features/settings/settings.repo";
import type { ProfitLine } from "@/features/summary/profit";
import { moveEntry, useDragOrder } from "@/ui/dragOrder";
import { IconChevron } from "@/ui/icons";
import { Empty, Panel } from "@/ui/primitives";
import { byBatchCount, workingVariantId } from "./activity";
import { AddVariantButton, VariantCard } from "./VariantCard";
import { createVariant, reorderVariants } from "./variant.repo";

interface Props {
  craft: Craft;
  variants: Variant[] | undefined;
  /** The viewed league's batches. */
  batches: Batch[];
  byBatch: Map<string, ProfitLine>;
  /** The variant a link pointed at: open and in view on arrival. */
  focus?: string;
  /** Absent while the lens is on another league. */
  onStartBatch: ((v: Variant) => void) | undefined;
}

const sectionKey = (s: BuildSection<Variant>) => s.build?.id ?? "every";

/**
 * With builds, variants sit under a heading per build ("Every build" for the
 * unbound ones), in the Builds tab's order; only the first group, the one
 * holding a linked variant and the one being worked on start open. Without
 * builds it's one list. The variant being worked on (the newest open
 * batch's) opens and is marked. Rows reorder by their grip within a group;
 * the order is the one every other tab lists variants in. A toggle lists
 * them most batches first instead (remembered), without grips.
 */
export function VariantsTab(props: Props) {
  const { craft, variants, focus } = props;
  const batches = props.batches.filter((b) => b.craftId === craft.id);
  const working = workingVariantId(batches);
  const byBatches = useSetting<boolean>(SETTING_KEYS.variantsByBatches, false);
  const sections = buildSections(variants ?? [], craft.builds)
    .filter((s) => s.rows.length > 0)
    .map((s) => (byBatches ? { ...s, rows: byBatchCount(s.rows, batches) } : s));
  const grouped = sections.some((s) => s.build);
  const [open, setOpen] = useState<Set<string>>(() => new Set());
  // The first group and a linked variant's group open once they're known; toggles stay the user's.
  const firstKey = sections[0] && sectionKey(sections[0]);
  const focused = sections.find((s) => s.rows.some((v) => v.id === focus));
  const focusKey = focused && sectionKey(focused);
  const workingSection = sections.find((s) => s.rows.some((v) => v.id === working));
  const workingKey = workingSection && sectionKey(workingSection);
  const seeded = useRef(new Set<string>());
  useEffect(() => {
    const fresh = [firstKey, focusKey, workingKey].filter(
      (k): k is string => k !== undefined && !seeded.current.has(k),
    );
    if (fresh.length === 0) return;
    for (const k of fresh) seeded.current.add(k);
    setOpen((o) => new Set([...o, ...fresh]));
  }, [firstKey, focusKey, workingKey]);

  // Display order is the stored order: a group's move renumbers the whole list as shown.
  const move = (key: string, from: number, to: number) =>
    reorderVariants(
      sections.flatMap((s) =>
        (sectionKey(s) === key ? moveEntry(s.rows, from, to) : s.rows).map((v) => v.id),
      ),
    );

  return (
    <Panel
      flourish
      title="Variants"
      right={
        (variants?.length ?? 0) > 1 && (
          <button
            type="button"
            className={`btn btn--sm ${byBatches ? "" : "btn--ghost"}`}
            aria-pressed={byBatches}
            title={
              byBatches
                ? "Listed by batches, most first. Click for your own order (drag to change it)."
                : "In your own order. Click to list the variants with the most batches first."
            }
            onClick={() => void setSetting(SETTING_KEYS.variantsByBatches, !byBatches)}
          >
            Most batches first
          </button>
        )
      }
    >
      <div className="stack">
        {sections.map((s) => {
          const key = sectionKey(s);
          const list = (
            <VariantList
              key={key}
              {...props}
              batches={batches}
              working={working}
              sorted={byBatches}
              rows={s.rows}
              onMove={(from, to) => move(key, from, to)}
            />
          );
          if (!grouped) return list;
          const isOpen = open.has(key);
          return (
            <div key={key} className="stack">
              <button
                type="button"
                className={`variant-group ${isOpen ? "variant-group--open" : ""}`}
                onClick={() =>
                  setOpen((o) => {
                    const next = new Set(o);
                    if (isOpen) next.delete(key);
                    else next.add(key);
                    return next;
                  })
                }
              >
                <IconChevron className="variant-group__chev" />
                <span>{s.build?.name ?? "Every build"}</span>
                <span className="variant-group__count">
                  {s.rows.length} variant{s.rows.length === 1 ? "" : "s"}
                </span>
              </button>
              {isOpen && list}
            </div>
          );
        })}
        {variants && variants.length === 0 && (
          <Empty title="No variants yet">
            A variant is one way of executing this craft: a base you start from and a material plan
            you apply per item.
          </Empty>
        )}
        <AddVariantButton onAdd={(name) => createVariant(craft.id, name)} />
      </div>
    </Panel>
  );
}

function VariantList({
  craft,
  rows,
  batches,
  byBatch,
  focus,
  working,
  sorted,
  onStartBatch,
  onMove,
}: Props & {
  rows: Variant[];
  /** The variant of the newest open batch. */
  working: string | undefined;
  /** Listed by batches: no reordering by hand. */
  sorted: boolean;
  onMove: (from: number, to: number) => void;
}) {
  const drag = useDragOrder(onMove);
  return (
    <div className="stack">
      {rows.map((v, i) => (
        <div key={v.id} {...drag.row(i)}>
          <VariantCard
            craft={craft}
            variant={v}
            initiallyOpen={v.id === focus}
            working={v.id === working}
            onStartBatch={onStartBatch && (() => onStartBatch(v))}
            batches={batches.filter((b) => b.variantId === v.id)}
            byBatch={byBatch}
            grip={rows.length > 1 && !sorted ? drag.grip(i) : undefined}
          />
        </div>
      ))}
    </div>
  );
}
