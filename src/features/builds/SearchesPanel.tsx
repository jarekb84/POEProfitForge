import { useState } from "react";
import { newId } from "@/db/ids";
import type { Build, Craft, OutcomeTier, Variant } from "@/domain/craft";
import { updateCraft } from "@/features/crafts/craft.repo";
import { IconPlus } from "@/ui/icons";
import { Empty, Panel } from "@/ui/primitives";
import { BuildEditRow, BuildRow } from "./BuildRow";
import { baseSearchOf } from "./bound";
import { removeBuild } from "./build.repo";
import { buildSections } from "./buildSections";
import { generalVariant, newBaseVariant, newBuildVariant } from "./openBuildVariant";
import { TierEditRow } from "./TierEditRow";
import { TierRow } from "./TierRow";

/**
 * Trade searches: what a craft's results sell as (and, marked *base*, what it
 * buys), each with how many listings it shows and the last price seen there.
 * A new search is named, linked, counted and priced in one pass; re-checking
 * is one click on the link, then the count and price typed on the row — no
 * edit mode. Optional builds ("Armour/Evasion gloves", "Evasion gloves") hold
 * permutations side by side, each with its own searches.
 */
export function SearchesPanel({ craft, variants }: { craft: Craft; variants: Variant[] }) {
  const [editingId, setEditingId] = useState<string>();
  const [editingBuildId, setEditingBuildId] = useState<string>();
  const builds = craft.builds ?? [];

  const setTiers = (outcomeTiers: OutcomeTier[]) => updateCraft(craft.id, { outcomeTiers });
  const setBuilds = (next: Build[]) => updateCraft(craft.id, { builds: next });
  const patch = (id: string, p: Partial<OutcomeTier>) =>
    setTiers(craft.outcomeTiers.map((t) => (t.id === id ? { ...t, ...p } : t)));
  const remove = (id: string) => setTiers(craft.outcomeTiers.filter((x) => x.id !== id));

  const addTier = async (buildId?: string) => {
    const id = newId();
    await setTiers([...craft.outcomeTiers, { id, name: "", buildId }]);
    setEditingId(id);
  };
  const addBuild = async () => {
    const id = newId();
    await setBuilds([...builds, { id, name: "" }]);
    setEditingBuildId(id);
  };
  const patchBuild = (id: string, p: Partial<Build>) =>
    setBuilds(builds.map((b) => (b.id === id ? { ...b, ...p } : b)));

  const sections = buildSections(craft.outcomeTiers, builds);

  return (
    <Panel
      flourish
      title="Trade searches"
      right={
        <span className="row" style={{ gap: 4 }}>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={addBuild}
            title="Who the output is for — an armour type, a skill — with its own searches"
          >
            <IconPlus /> Build
          </button>
          <button type="button" className="btn btn--sm" onClick={() => addTier()}>
            <IconPlus /> Search
          </button>
        </span>
      }
    >
      {sections.length === 0 && (
        <Empty title="No trade searches yet">
          Save a trade search for each kind of result you sell (“2 prefixes + 2 suffixes”) and
          record what you see there: how many are listed and at what price. A search whose price
          collapses is your saturation warning. Builds compare permutations: armour gloves against
          evasion, one skill against another.
        </Empty>
      )}
      {sections.length > 0 && (
        <table className="table tiers">
          <thead>
            <tr>
              <th style={{ width: 34 }} />
              <th>Search</th>
              <th className="r">Listed</th>
              <th>Last seen</th>
              <th>Re-check</th>
              <th />
            </tr>
          </thead>
          {sections.map(({ build, rows }) => (
            <tbody key={build?.id ?? "craft"}>
              {build &&
                (build.id === editingBuildId ? (
                  <BuildEditRow
                    build={build}
                    onDone={(name, p) => {
                      if (name) patchBuild(build.id, { ...p, name });
                      else removeBuild(craft.id, build.id);
                      setEditingBuildId(undefined);
                    }}
                    onCancel={() => {
                      if (!build.name) removeBuild(craft.id, build.id);
                      setEditingBuildId(undefined);
                    }}
                  />
                ) : (
                  <BuildRow
                    build={build}
                    craftId={craft.id}
                    count={rows.length}
                    // Variants from a base search are listed on that search's row instead.
                    variants={variants.filter(
                      (v) => v.buildId === build.id && !baseSearchOf(craft, v),
                    )}
                    onPatch={(p) => patchBuild(build.id, p)}
                    onAddTier={() => addTier(build.id)}
                    onAddVariant={() =>
                      newBuildVariant(craft, build, generalVariant(craft, variants))
                    }
                    onEdit={() => setEditingBuildId(build.id)}
                    onRemove={() => removeBuild(craft.id, build.id)}
                  />
                ))}
              {rows.map((t) =>
                t.id === editingId ? (
                  <TierEditRow
                    key={t.id}
                    tier={t}
                    builds={builds}
                    onDone={(p) => {
                      if (!p.name.trim()) remove(t.id);
                      else patch(t.id, p);
                      setEditingId(undefined);
                    }}
                    onCancel={() => {
                      if (!t.name.trim()) remove(t.id);
                      setEditingId(undefined);
                    }}
                  />
                ) : (
                  <TierRow
                    key={t.id}
                    tier={t}
                    craftId={craft.id}
                    variants={t.base ? variants.filter((v) => v.baseSearchId === t.id) : undefined}
                    onAddVariant={t.base ? () => newBaseVariant(craft, t, variants) : undefined}
                    onPatch={(p) => patch(t.id, p)}
                    onEdit={() => setEditingId(t.id)}
                    onRemove={() => remove(t.id)}
                  />
                ),
              )}
            </tbody>
          ))}
        </table>
      )}
    </Panel>
  );
}
