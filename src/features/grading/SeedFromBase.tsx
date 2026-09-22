// "Seed from base": one wish-list row per family that can roll on a base, as filler.
import { useEffect, useMemo, useState } from "react";
import { newId } from "@/db/ids";
import type { DesiredModifier, Item } from "@/domain/entities";
import { knowledge } from "@/knowledge";
import { modPool, type PoolBase } from "@/knowledge/modpool";
import { Autocomplete } from "@/ui/autocomplete";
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
  const [ready, setReady] = useState(modPool.isLoaded);
  useEffect(() => {
    modPool.load().then(() => setReady(true));
  }, []);
  const suggested = useMemo(() => commonBase(items), [items]);

  const seed = (base: string) => {
    if (!modPool.baseNamed(base)) {
      toast.error(`No such base: “${base}”.`);
      return;
    }
    const rows = seedRows(base, existing);
    if (rows.length === 0) {
      toast.notify(`Every family that rolls on ${base} is already listed.`);
      return;
    }
    onSeed(rows);
    toast.notify(`Added ${rows.length} families from ${base} as filler.`);
  };

  return (
    <div className="row" style={{ gap: 6 }}>
      <span className="label">Seed from base</span>
      <InfoTip text="Adds one row per modifier family that can roll on the base (T1 wording, prefix/suffix from the game data), as filler. Promote the ones poe.ninja shows; mark the trash. Desecrated and essence mods are added by hand." />
      <Autocomplete<PoolBase>
        size="sm"
        width={280}
        placeholder={ready ? "Base type, e.g. “Elite Greathelm”" : "Loading mod pools…"}
        initial={suggested ?? ""}
        clearOnPick={false}
        suggest={(q) =>
          ready
            ? modPool.searchBases(q, 10).map((b) => ({
                key: b.name,
                value: b,
                label: (
                  <span>
                    {b.name} <span className="dim">{b.class}</span>
                  </span>
                ),
              }))
            : []
        }
        onPick={(b) => seed(b.name)}
        onFreeText={(t) => seed(t.trim())}
      />
    </div>
  );
}
