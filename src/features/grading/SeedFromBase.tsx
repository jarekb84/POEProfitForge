// "Seed from base": one wish-list row per family that can roll on an item
// class and attribute flavour, as filler.
import { useEffect, useMemo, useState } from "react";
import { newId } from "@/db/ids";
import type { Item } from "@/domain/batch";
import type { DesiredModifier } from "@/domain/craft";
import { knowledge } from "@/knowledge";
import { attributeKey, modPool } from "@/knowledge/modpool";
import { useModPool } from "@/knowledge/ready";
import { InfoTip } from "@/ui/primitives";
import { useToast } from "@/ui/toast";

/** The base this craft is mostly run on, by how many of its items were bought as it. */
export function commonBase(items: Item[]): string | undefined {
  const counts = new Map<string, number>();
  for (const it of items) {
    const b = it.base.baseType;
    if (b) counts.set(b, (counts.get(b) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
}

/**
 * Rows for every ordinary family on the base that the list does not already
 * carry: the T1 text as the template, the affix from the data, class filler
 * — the user promotes what poe.ninja shows and marks the trash. Desecrated
 * and essence-only families are left to the add box.
 */
export function seedRows(baseName: string, existing: DesiredModifier[]): DesiredModifier[] {
  const fams = modPool.familiesFor(baseName) ?? [];
  const have = new Set(existing.map((m) => m.template.toLowerCase()));
  const out: DesiredModifier[] = [];
  for (const f of fams) {
    if (f.domain !== "item" || have.has(f.template.toLowerCase())) continue;
    have.add(f.template.toLowerCase());
    const statRef = f.template.includes(" / ")
      ? undefined
      : knowledge.isLoaded
        ? knowledge.statByTemplateText(f.template)?.ref
        : undefined;
    out.push({ id: newId(), template: f.template, statRef, affix: f.affix, class: "filler" });
  }
  return out;
}

/**
 * What can roll is decided by the item class and its attribute flavour — an
 * Intelligence helmet and a Strength one share almost nothing — not by which
 * named base of that flavour you happen to buy. So the picker asks for those
 * two, and seeds from the plainest base carrying them. Pre-set to whatever
 * the craft is mostly run on.
 */
export function SeedFromBase({
  items,
  existing,
  onSeed,
}: {
  items: Item[];
  existing: DesiredModifier[];
  onSeed: (rows: DesiredModifier[]) => void;
}) {
  const toast = useToast();
  const ready = useModPool();
  const suggested = useMemo(() => commonBase(items), [items]);
  const [itemClass, setItemClass] = useState("");
  const [attr, setAttr] = useState("");

  // Once the pool can answer, start where this craft already works.
  useEffect(() => {
    if (!ready || itemClass) return;
    const base = suggested ? modPool.baseNamed(suggested) : undefined;
    if (!base) return;
    setItemClass(base.class);
    setAttr(attributeKey(base.tags));
  }, [ready, suggested, itemClass]);

  const classes = useMemo(() => (ready ? modPool.classes() : []), [ready]);
  const subtypes = useMemo(
    () => (ready && itemClass ? modPool.subtypesFor(itemClass) : []),
    [ready, itemClass],
  );
  const chosen = subtypes.find((s) => s.key === attr) ?? subtypes[0];

  const seed = () => {
    if (!chosen) return;
    const rows = seedRows(chosen.base, existing);
    const what = subtypes.length > 1 ? `${itemClass} · ${chosen.label}` : itemClass;
    if (rows.length === 0) {
      toast.notify(`Every family that rolls on ${what} is already listed.`);
      return;
    }
    onSeed(rows);
    toast.notify(`Added ${rows.length} families from ${what} as filler.`);
  };

  return (
    <div className="row" style={{ gap: 6 }}>
      <span className="label">Seed from base</span>
      <InfoTip text="Adds one row per modifier family that can roll on this kind of base (T1 wording, prefix/suffix from the game data), as filler. Promote the ones poe.ninja shows; mark the trash. Desecrated and essence mods are added by hand." />
      <select
        className="input input--sm"
        style={{ width: 150 }}
        value={itemClass}
        disabled={!ready}
        onChange={(e) => {
          setItemClass(e.target.value);
          setAttr("");
        }}
      >
        <option value="">{ready ? "Item class…" : "Loading mod pools…"}</option>
        {classes.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </select>
      {subtypes.length > 1 && (
        <select
          className="input input--sm"
          style={{ width: 190 }}
          value={chosen?.key ?? ""}
          onChange={(e) => setAttr(e.target.value)}
        >
          {subtypes.map((s) => (
            <option
              key={s.key}
              value={s.key}
              title={`${s.count} base${s.count === 1 ? "" : "s"}; reads the pool of ${s.base}`}
            >
              {s.label}
            </option>
          ))}
        </select>
      )}
      <button
        type="button"
        className="btn btn--sm"
        disabled={!chosen}
        onClick={seed}
        title={chosen ? `Reads the pool of ${chosen.base}` : "Pick an item class first"}
      >
        Seed
      </button>
    </div>
  );
}
