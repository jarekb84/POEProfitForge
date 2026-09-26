import { useRef, useState } from "react";
import { newId } from "@/db/ids";
import type { Build, Craft, OutcomeTier } from "@/domain/entities";
import { updateCraft } from "@/features/crafts/craft.repo";
import { IconEdit, IconPlus, IconX } from "@/ui/icons";
import { ConfirmButton } from "@/ui/inputs";
import { Empty, Panel } from "@/ui/primitives";
import { buildSections } from "./buildSections";
import { TIER_COLUMNS, TierEditRow, TierRow } from "./TierRow";

/**
 * Trade searches: what a craft's results sell as (and, marked *base*, what it
 * buys), each with how many listings it shows and the last price seen there.
 * A new search is named, linked, counted and priced in one pass; re-checking
 * is one click on the link, then the count and price typed on the row — no
 * edit mode. Optional builds ("Armour/Evasion gloves", "Evasion gloves") hold
 * permutations side by side, each with its own searches.
 */
export function SearchesPanel({ craft }: { craft: Craft }) {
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
  const renameBuild = (id: string, name: string) =>
    name ? setBuilds(builds.map((b) => (b.id === id ? { ...b, name } : b))) : removeBuild(id);
  /** Drops the build only; its searches stay, as the craft's own. */
  const removeBuild = (id: string) =>
    updateCraft(craft.id, {
      builds: builds.filter((b) => b.id !== id),
      outcomeTiers: craft.outcomeTiers.map((t) =>
        t.buildId === id ? { ...t, buildId: undefined } : t,
      ),
    });

  const sections = buildSections(craft.outcomeTiers, (t) => t, builds);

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
                    onDone={(name) => {
                      renameBuild(build.id, name);
                      setEditingBuildId(undefined);
                    }}
                    onCancel={() => {
                      if (!build.name) removeBuild(build.id);
                      setEditingBuildId(undefined);
                    }}
                  />
                ) : (
                  <BuildRow
                    build={build}
                    count={rows.length}
                    onAddTier={() => addTier(build.id)}
                    onEdit={() => setEditingBuildId(build.id)}
                    onRemove={() => removeBuild(build.id)}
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

function BuildRow({
  build,
  count,
  onAddTier,
  onEdit,
  onRemove,
}: {
  build: Build;
  count: number;
  onAddTier: () => void;
  onEdit: () => void;
  onRemove: () => void;
}) {
  return (
    <tr className="tiers__group">
      <td colSpan={TIER_COLUMNS}>
        <span className="row row--between">
          <span className="row" style={{ gap: 8 }}>
            <span className="tiers__group-name">{build.name}</span>
            {count === 0 && <span className="dim">no searches yet</span>}
          </span>
          <span className="row" style={{ gap: 2 }}>
            <button type="button" className="btn btn--ghost btn--sm" onClick={onAddTier}>
              <IconPlus /> Search
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--sm btn--icon"
              title="Rename build"
              onClick={onEdit}
            >
              <IconEdit />
            </button>
            <ConfirmButton
              className="btn btn--ghost btn--sm btn--icon btn--danger"
              title="Remove this build — its searches stay, as the craft's own"
              confirmText="Remove?"
              onConfirm={onRemove}
            >
              <IconX />
            </ConfirmButton>
          </span>
        </span>
      </td>
    </tr>
  );
}

/** Build name; Enter or blur commits, Escape cancels. An empty name removes the build. */
function BuildEditRow({
  build,
  onDone,
  onCancel,
}: {
  build: Build;
  onDone: (name: string) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(build.name);
  // Escape unmounts the field; a blur that follows must not commit.
  const cancelled = useRef(false);
  return (
    <tr className="tiers__group">
      <td colSpan={TIER_COLUMNS}>
        <input
          className="input input--sm"
          placeholder="Build name — e.g. “Armour/Evasion gloves”"
          value={name}
          // biome-ignore lint/a11y/noAutofocus: a new build is named right away
          autoFocus
          style={{ minWidth: 260 }}
          onChange={(e) => setName(e.target.value)}
          onBlur={() => {
            if (!cancelled.current) onDone(name.trim());
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") (e.target as HTMLInputElement).blur();
            if (e.key === "Escape") {
              cancelled.current = true;
              onCancel();
            }
          }}
        />
      </td>
    </tr>
  );
}
