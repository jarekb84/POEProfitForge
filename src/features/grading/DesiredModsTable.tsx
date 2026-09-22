// The wish-list table: modifier, affix, build %, class, notes. Keyboard-first.
import { useMemo, useState } from "react";
import type { DesiredModifier } from "@/domain/entities";
import { IconX } from "@/ui/icons";
import { InlineText, moveFocusInColumn, NumberField } from "@/ui/inputs";
import { InfoTip, Pill } from "@/ui/primitives";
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
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>();
  const sorted = useMemo(() => {
    if (!sort) return mods;
    const cmp: Record<SortKey, (a: DesiredModifier, b: DesiredModifier) => number> = {
      template: (a, b) => a.template.localeCompare(b.template),
      affix: (a, b) => a.affix.localeCompare(b.affix),
      buildPct: (a, b) => (b.buildPct ?? -1) - (a.buildPct ?? -1),
      class: (a, b) => CLASS_ORDER[a.class] - CLASS_ORDER[b.class],
    };
    return mods
      .map((m, i) => ({ m, i }))
      .sort((x, y) => sort.dir * cmp[sort.key](x.m, y.m) || x.i - y.i)
      .map((x) => x.m);
  }, [mods, sort]);

  const toggleSort = (key: SortKey) =>
    setSort((s) =>
      s?.key === key ? (s.dir === 1 ? { key, dir: -1 } : undefined) : { key, dir: 1 },
    );
  const arrow = (key: SortKey) => (sort?.key === key ? (sort.dir === 1 ? " ▲" : " ▼") : "");

  return (
    <table className="table mods">
      <colgroup>
        <col />
        <col style={{ width: 90 }} />
        <col style={{ width: 110 }} />
        <col style={{ width: 120 }} />
        <col style={{ width: "30%" }} />
        <col style={{ width: 40 }} />
      </colgroup>
      <thead>
        <tr>
          <th>
            <SortHeader
              label="Modifier"
              onClick={() => toggleSort("template")}
              arrow={arrow("template")}
            />
          </th>
          <th>
            <SortHeader label="Affix" onClick={() => toggleSort("affix")} arrow={arrow("affix")} />
            <InfoTip text="Prefix or suffix. Guessed from the modifier text; click the badge to flip it." />
          </th>
          <th className="r">
            <SortHeader
              label="Build %"
              onClick={() => toggleSort("buildPct")}
              arrow={arrow("buildPct")}
            />
            <InfoTip text="Share of researched builds using this modifier (poe.ninja). Added to the class points: a 64% good is worth 94 at T1, a 35% one 65." />
          </th>
          <th>
            <SortHeader label="Class" onClick={() => toggleSort("class")} arrow={arrow("class")} />
            <InfoTip text="Premium: what you go out of your way for — several together make the item. Good: many builds use it. Filler: attributes, tolerated. Trash: adds nothing. The tier it lands at walks a class down: a T3 premium counts as good, a T5 good as filler." />
          </th>
          <th>Notes</th>
          <th />
        </tr>
      </thead>
      <tbody onKeyDown={moveFocusInColumn}>
        {sorted.map((m) => (
          <tr key={m.id} className={m.class === "trash" ? "dim" : undefined}>
            <td className="mod">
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
            <td className="notes">
              <InlineText
                value={m.notes ?? ""}
                placeholder="add note"
                className="subtle"
                onCommit={(notes) => onPatch(m.id, { notes })}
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

function SortHeader({
  label,
  arrow,
  onClick,
}: {
  label: string;
  arrow: string;
  onClick: () => void;
}) {
  return (
    <button type="button" className="th-sort" onClick={onClick} title="Sort by this column">
      {label}
      {arrow}
    </button>
  );
}
