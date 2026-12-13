// The batch page's right-hand toolbox: material prices side by side in ex, c and div. Folds away.
import { useMemo } from "react";
import type { Batch, Item, Variant } from "@/domain/entities";
import { ConversionTable } from "@/features/prices/ConversionTable";
import { conversionSections } from "@/features/prices/conversion";
import { useLatestSnapshot, useSnapshot } from "@/features/prices/snapshot.repo";
import { SETTING_KEYS, setSetting, useSetting } from "@/features/settings/settings.repo";
import { useAllVariants } from "@/features/variants/variant.repo";
import { IconX } from "@/ui/icons";
import { CurrencyIcon } from "@/ui/primitives";
import { relativeTime } from "@/ui/time";
import { batchOneOffs } from "./materialSlots";

/**
 * Mixed currencies are hard to weigh in your head: a base in chaos, bones in
 * exalts, results in divines. This lists the anchors, the variant's
 * materials, the batch's one-offs and the craft's other variants' materials,
 * each priced in all three at the batch's craft-time rates (the newest,
 * before crafting starts). Open or folded, it stays as it was left.
 */
export function BatchToolbox({
  batch,
  variant,
  items,
}: {
  batch: Batch;
  variant: Variant;
  items: Item[];
}) {
  const open = useSetting<boolean>(SETTING_KEYS.priceToolbox, false);
  const setOpen = (v: boolean) => void setSetting(SETTING_KEYS.priceToolbox, v);
  const craftSnap = useSnapshot(batch.craftSnapshotId);
  const latest = useLatestSnapshot(batch.league);
  const snapshot = craftSnap ?? latest;
  const variants = useAllVariants();
  const sections = useMemo(() => {
    const planned = [...variant.standard, ...variant.situational].map((e) => e.currency);
    const others = (variants ?? []).filter(
      (v) => v.craftId === batch.craftId && v.id !== variant.id && !v.archived,
    );
    return conversionSections(variant, batchOneOffs(items, planned), others);
  }, [variant, variants, items, batch.craftId]);

  if (!open) {
    return (
      <button
        type="button"
        className="toolbox-tab"
        onClick={() => setOpen(true)}
        title="Material prices in ex, c and div side by side"
        aria-label="Prices"
        aria-expanded={false}
      >
        <CurrencyIcon currency="Divine Orb" size={18} />
        <span>Prices</span>
      </button>
    );
  }
  return (
    <aside className="toolbox panel">
      <div className="row row--between mb">
        <h2 className="heading heading--lg">Prices</h2>
        <button
          type="button"
          className="btn btn--ghost btn--sm btn--icon"
          onClick={() => setOpen(false)}
          title="Fold the price toolbox away"
          aria-label="Close prices"
        >
          <IconX />
        </button>
      </div>
      <ConversionTable sections={sections} rates={snapshot?.rates} />
      <div className="kbd-hint mt">
        {snapshot
          ? `${craftSnap ? "Craft-time" : "Newest"} prices · ${relativeTime(snapshot.takenAt)}`
          : "No prices yet"}
      </div>
    </aside>
  );
}
