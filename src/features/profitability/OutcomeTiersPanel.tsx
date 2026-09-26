import { useRef, useState } from "react";
import { newId } from "@/db/ids";
import type { Craft, OutcomeTier, OutcomeTierGroup } from "@/domain/entities";
import { updateCraft } from "@/features/crafts/craft.repo";
import { IconEdit, IconPlus, IconX } from "@/ui/icons";
import { ConfirmButton } from "@/ui/inputs";
import { Empty, Panel } from "@/ui/primitives";
import { TIER_COLUMNS, TierEditRow, TierRow } from "./TierRow";
import { tierSections } from "./tierGroups";

/**
 * Outcome tiers: the quality brackets a craft's results fall into, each with
 * a saved trade search, how many listings it shows and the last price seen
 * there. A new tier is named, linked, counted and priced in one pass;
 * re-checking is one click on the link, then the count and price typed on
 * the row — no edit mode. Optional group headings ("Armour base", "Evasion
 * base") hold permutations side by side.
 */
export function OutcomeTiersPanel({ craft }: { craft: Craft }) {
  const [editingId, setEditingId] = useState<string>();
  const [editingGroupId, setEditingGroupId] = useState<string>();
  const groups = craft.tierGroups ?? [];

  const setTiers = (outcomeTiers: OutcomeTier[]) => updateCraft(craft.id, { outcomeTiers });
  const setGroups = (tierGroups: OutcomeTierGroup[]) => updateCraft(craft.id, { tierGroups });
  const patch = (id: string, p: Partial<OutcomeTier>) =>
    setTiers(craft.outcomeTiers.map((t) => (t.id === id ? { ...t, ...p } : t)));
  const remove = (id: string) => setTiers(craft.outcomeTiers.filter((x) => x.id !== id));

  const addTier = async (groupId?: string) => {
    const id = newId();
    await setTiers([...craft.outcomeTiers, { id, name: "", groupId }]);
    setEditingId(id);
  };
  const addGroup = async () => {
    const id = newId();
    await setGroups([...groups, { id, name: "" }]);
    setEditingGroupId(id);
  };
  const renameGroup = (id: string, name: string) =>
    name ? setGroups(groups.map((g) => (g.id === id ? { ...g, name } : g))) : removeGroup(id);
  /** Drops the heading only; its tiers stay, ungrouped. */
  const removeGroup = (id: string) =>
    updateCraft(craft.id, {
      tierGroups: groups.filter((g) => g.id !== id),
      outcomeTiers: craft.outcomeTiers.map((t) =>
        t.groupId === id ? { ...t, groupId: undefined } : t,
      ),
    });

  const sections = tierSections(craft.outcomeTiers, (t) => t, groups);

  return (
    <Panel
      flourish
      title="Outcome tiers"
      right={
        <span className="row" style={{ gap: 4 }}>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={addGroup}
            title="A heading to hold related tiers — one per base or permutation"
          >
            <IconPlus /> Group
          </button>
          <button type="button" className="btn btn--sm" onClick={() => addTier()}>
            <IconPlus /> Tier
          </button>
        </span>
      }
    >
      {sections.length === 0 && (
        <Empty title="No outcome tiers yet">
          Describe the quality brackets your results land in (“2 prefixes + 2 suffixes”), save a
          trade search for each, and record what you see there: how many are listed and at what
          price. A tier whose price collapses is your saturation warning. Groups compare
          permutations: armour base against evasion, three good mods against four.
        </Empty>
      )}
      {sections.length > 0 && (
        <table className="table tiers">
          <thead>
            <tr>
              <th style={{ width: 34 }} />
              <th>Tier</th>
              <th className="r">Listed</th>
              <th>Last seen</th>
              <th>Re-check</th>
              <th />
            </tr>
          </thead>
          {sections.map(({ group, rows }) => (
            <tbody key={group?.id ?? "ungrouped"}>
              {group &&
                (group.id === editingGroupId ? (
                  <GroupEditRow
                    group={group}
                    onDone={(name) => {
                      renameGroup(group.id, name);
                      setEditingGroupId(undefined);
                    }}
                    onCancel={() => {
                      if (!group.name) removeGroup(group.id);
                      setEditingGroupId(undefined);
                    }}
                  />
                ) : (
                  <GroupRow
                    group={group}
                    count={rows.length}
                    onAddTier={() => addTier(group.id)}
                    onEdit={() => setEditingGroupId(group.id)}
                    onRemove={() => removeGroup(group.id)}
                  />
                ))}
              {rows.map((t) =>
                t.id === editingId ? (
                  <TierEditRow
                    key={t.id}
                    tier={t}
                    groups={groups}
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

function GroupRow({
  group,
  count,
  onAddTier,
  onEdit,
  onRemove,
}: {
  group: OutcomeTierGroup;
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
            <span className="tiers__group-name">{group.name}</span>
            {count === 0 && <span className="dim">no tiers yet</span>}
          </span>
          <span className="row" style={{ gap: 2 }}>
            <button type="button" className="btn btn--ghost btn--sm" onClick={onAddTier}>
              <IconPlus /> Tier
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--sm btn--icon"
              title="Rename group"
              onClick={onEdit}
            >
              <IconEdit />
            </button>
            <ConfirmButton
              className="btn btn--ghost btn--sm btn--icon btn--danger"
              title="Remove this heading — its tiers stay, ungrouped"
              confirmText="Ungroup?"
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

/** Group name; Enter or blur commits, Escape cancels. An empty name removes the heading. */
function GroupEditRow({
  group,
  onDone,
  onCancel,
}: {
  group: OutcomeTierGroup;
  onDone: (name: string) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(group.name);
  // Escape unmounts the field; a blur that follows must not commit.
  const cancelled = useRef(false);
  return (
    <tr className="tiers__group">
      <td colSpan={TIER_COLUMNS}>
        <input
          className="input input--sm"
          placeholder="Group name — e.g. “Armour base”"
          value={name}
          // biome-ignore lint/a11y/noAutofocus: a new group is named right away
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
