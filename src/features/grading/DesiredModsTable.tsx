// The wish-list table: modifier, affix, build %, class, who it helps. Keyboard-first.
import type { DesiredModifier } from "@/domain/craft";
import { UsePicker } from "@/features/worth/UsePicker";
import { useModifierUses } from "@/features/worth/uses";
import { IconX } from "@/ui/icons";
import { moveFocusInColumn, NumberField } from "@/ui/inputs";
import { InfoTip, Pill } from "@/ui/primitives";
import { type Sorters, SortHeader, useSort } from "@/ui/sort";
import { ClassPicker } from "./ClassPicker";

/** Resistances, attributes and speed are almost always suffixes; the rest defaults to prefix. */
export function guessAffix(template: string): "prefix" | "suffix" {
  return /Resistance|to (Strength|Dexterity|Intelligence|all Attributes)|Attack Speed|Cast Speed|Rarity|Accuracy|Critical|Light Radius|Stun|Ailment|Charm|Mana Regeneration|Life Regeneration/i.test(
    template,
  )
    ? "suffix"
    : "prefix";
}

type SortKey = "template" | "affix" | "buildPct" | "class";
const CLASS_ORDER: Record<DesiredModifier["class"], number> = {
  premium: 0,
  good: 1,
  filler: 2,
  trash: 3,
};
/** Premium ranks highest, so the first click on Class puts it on top. */
const SORTERS: Sorters<DesiredModifier, SortKey> = {
  template: (m) => m.template,
  affix: (m) => m.affix,
  buildPct: (m) => m.buildPct,
  class: (m) => -CLASS_ORDER[m.class],
};

/**
 * ↑/↓ move within a column, Tab from Build % returns to the add box,
 * sorting is a click on a header.
 */
export function DesiredModsTable({
  mods,
  focusId,
  onPatch,
  onRemove,
  onTabOut,
}: {
  mods: DesiredModifier[];
  /** The row whose Build % should receive focus when it appears. */
  focusId: string | undefined;
  onPatch: (id: string, patch: Partial<DesiredModifier>) => void;
  onRemove: (id: string) => void;
  onTabOut: () => void;
}) {
  const { sorted, sort, toggle } = useSort(mods, SORTERS);
  const { usesOf, setUses } = useModifierUses();
  const head = { sort, onSort: toggle };

  return (
    <table className="table mods">
      <colgroup>
        <col />
        <col style={{ width: 90 }} />
        <col style={{ width: 110 }} />
        <col style={{ width: 120 }} />
        <col style={{ width: 110 }} />
        <col style={{ width: 40 }} />
      </colgroup>
      <thead>
        <tr>
          <th>
            <SortHeader label="Modifier" column="template" {...head} />
          </th>
          <th>
            <SortHeader label="Affix" column="affix" {...head} />
            <InfoTip text="Prefix or suffix. Guessed from the modifier text; click the badge to flip it." />
          </th>
          <th className="r">
            <SortHeader label="Build %" column="buildPct" {...head} />
            <InfoTip text="Share of researched builds using this modifier (poe.ninja). Added to the class points: a 64% good is worth 94 at T1, a 35% one 65." />
          </th>
          <th>
            <SortHeader label="Class" column="class" {...head} />
            <InfoTip text="Premium: what you go out of your way for — several together make the item. Good: many builds use it. Filler: attributes, tolerated. Trash: adds nothing. The tier it lands at walks a class down: a T3 premium counts as good, a T5 good as filler." />
          </th>
          <th>
            For
            <InfoTip text="Who it helps: attacks, spells, minions. Guessed from the wording; click a letter to correct it, once for every craft." />
          </th>
          <th />
        </tr>
      </thead>
      <tbody onKeyDown={moveFocusInColumn}>
        {sorted.map((m) => (
          <tr key={m.id} className={m.class === "trash" ? "dim" : undefined}>
            <td className="mod" title={m.notes || undefined}>
              {m.template}
              {!m.statRef && (
                <span
                  className="dim"
                  title={
                    m.template.includes(" / ")
                      ? "Hybrid — every line must be on the same modifier, matched on exact wording"
                      : "Free text — matched on exact wording only"
                  }
                  style={{ marginLeft: 6, fontSize: 11 }}
                >
                  {m.template.includes(" / ") ? "(hybrid)" : "(free text)"}
                </span>
              )}
            </td>
            <td>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                style={{ padding: 0 }}
                title="Toggle prefix / suffix — how the wish is filed; the stat counts wherever it lands (prefix, suffix or implicit)"
                onClick={() => onPatch(m.id, { affix: m.affix === "prefix" ? "suffix" : "prefix" })}
              >
                <Pill tone={m.affix}>{m.affix}</Pill>
              </button>
            </td>
            <td className="r">
              <NumberField
                value={m.buildPct}
                min={0}
                step={1}
                width={56}
                placeholder="—"
                suffix={<span className="dim">%</span>}
                autoFocus={m.id === focusId}
                onCommit={(v) => onPatch(m.id, { buildPct: v })}
                onKeyDown={(e) => {
                  if (e.key === "Tab" && !e.shiftKey) {
                    e.preventDefault();
                    (e.target as HTMLInputElement).blur();
                    onTabOut();
                  }
                }}
              />
            </td>
            <td>
              <ClassPicker value={m.class} onChange={(cls) => onPatch(m.id, { class: cls })} />
            </td>
            <td>
              <UsePicker
                uses={usesOf(m.statRef ?? m.template)}
                onChange={(uses) => setUses(m.statRef ?? m.template, uses)}
              />
            </td>
            <td>
              <button
                type="button"
                className="btn btn--ghost btn--sm btn--icon"
                title="Remove"
                onClick={() => onRemove(m.id)}
              >
                <IconX />
              </button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
