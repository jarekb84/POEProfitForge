import { useCallback, useMemo, useRef, useState } from "react";
import { newId } from "@/db/ids";
import type { Craft, DesiredModifier, Item } from "@/domain/entities";
import { parseItemText, toTemplate } from "@/domain/item-text/parse";
import type { ParsedItem } from "@/domain/item-text/types";
import { updateCraft } from "@/features/crafts/craft.repo";
import { LinksBar } from "@/features/crafts/LinksBar";
import { setGrade } from "@/features/items/item.repo";
import { knowledge } from "@/knowledge";
import { Autocomplete } from "@/ui/autocomplete";
import { IconRefresh, IconStar, IconX } from "@/ui/icons";
import { InlineText, moveFocusInColumn, NumberField } from "@/ui/inputs";
import { PasteBox } from "@/ui/paste";
import { Empty, InfoTip, Panel, Pill, useKnowledge } from "@/ui/primitives";
import { useToast } from "@/ui/toast";
import { GradeExplain, GradePill } from "./GradeView";
import {
  DEFAULT_DESIRABILITY,
  DEFAULT_KEY_MULTIPLIER,
  gradeIsStale,
  gradeItem,
  gradeWithRules,
  TIER_FACTOR_FLOOR,
  TIER_FACTOR_UNKNOWN,
  TIER_FACTORS,
} from "./grade";

export function ResearchTab({ craft, items }: { craft: Craft; items: Item[] }) {
  const ready = useKnowledge();
  const toast = useToast();
  const [trial, setTrial] = useState<ParsedItem>();
  const [explain, setExplain] = useState(false);

  const stale = useMemo(
    () => items.filter((i) => i.result && gradeIsStale(craft, i.grade)),
    [items, craft],
  );

  const setMods = (desiredMods: DesiredModifier[]) => updateCraft(craft.id, { desiredMods });
  // Keyboard flow: pick a modifier → focus lands on its Build % → Tab returns here.
  const addBox = useRef<HTMLInputElement>(null);
  const [focusId, setFocusId] = useState<string>();

  const addMod = (template: string, statRef?: string) => {
    if (craft.desiredMods.some((m) => m.template === template)) return;
    const id = newId();
    setFocusId(id);
    setMods([...craft.desiredMods, { id, template, statRef, affix: guessAffix(template) }]);
  };

  const patchMod = (id: string, patch: Partial<DesiredModifier>) =>
    setMods(craft.desiredMods.map((m) => (m.id === id ? { ...m, ...patch } : m)));

  const regrade = async () => {
    let n = 0;
    for (const it of stale) {
      if (!it.result) continue;
      await setGrade(it.id, gradeItem(craft, it.result));
      n++;
    }
    toast.notify(`Re-graded ${n} item${n === 1 ? "" : "s"}.`);
  };

  const onTrialPaste = useCallback((text: string) => setTrial(parseItemText(text)), []);
  const trialGrade = trial ? gradeWithRules(craft, trial) : undefined;

  return (
    <>
      <Panel
        flourish
        title="Desired modifiers"
        right={
          <div className="row">
            <LinksBar
              kind="research"
              links={craft.links}
              onChange={(links) => updateCraft(craft.id, { links })}
            />
            {stale.length > 0 && (
              <button
                type="button"
                className="btn btn--sm btn--primary"
                onClick={regrade}
                title="Rules changed since these were graded"
              >
                <IconRefresh /> Re-grade {stale.length}
              </button>
            )}
          </div>
        }
      >
        {craft.desiredMods.length === 0 && (
          <Empty title="What makes this craft's output valuable?">
            Add the modifiers you are chasing. Pasted results are scored against this list
            automatically.
          </Empty>
        )}
        {craft.desiredMods.length > 0 && (
          <DesiredModsTable
            mods={craft.desiredMods}
            focusId={focusId}
            onPatch={patchMod}
            onRemove={(id) => setMods(craft.desiredMods.filter((x) => x.id !== id))}
            onTabOut={() => addBox.current?.focus()}
          />
        )}
        <div className="mt">
          <Autocomplete<{ ref: string }>
            inputRef={addBox}
            placeholder={
              ready
                ? "Add a modifier — type roughly what you remember (e.g. “max life”, “cold res”)"
                : "Loading modifier data…"
            }
            suggest={(q) =>
              ready && q.trim()
                ? knowledge.searchStats(q, 12).map((s) => ({
                    key: s.ref,
                    value: { ref: s.ref },
                    label: <span className="mod">{s.ref}</span>,
                  }))
                : []
            }
            onPick={(s) => addMod(s.ref, s.ref)}
            onFreeText={(t) => addMod(toTemplate(t))}
          />
        </div>
      </Panel>

      <div className="grid-2">
        <Panel
          title="Grading"
          right={
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => setExplain((e) => !e)}
            >
              {explain ? "Hide" : "How it works"}
            </button>
          }
        >
          <p className="subtle" style={{ margin: "0 0 10px", fontSize: 12.5 }}>
            A result's grade is <b>how many desired modifiers landed at T1/T2</b>, with a ★ when a
            key modifier is among them.
            {explain && (
              <>
                {" "}
                Its <b>score</b> (used to suggest an outcome tier) is a sum of points: each landed
                modifier earns its build % scaled by tier — T1 full, T2 {TIER_FACTORS[2]}, T3{" "}
                {TIER_FACTORS[3]}, T4 {TIER_FACTORS[4]}, worse {TIER_FACTOR_FLOOR}; no tier data{" "}
                {TIER_FACTOR_UNKNOWN} — so a 90% mod at T1 is 90 points, at T2 77. A low roll nudges
                the tier toward the next one (a bottom-of-range T2 counts as a T2.5). The sum is
                multiplied when a key modifier lands. Unknown build % counts as{" "}
                {Math.round(DEFAULT_DESIRABILITY * 100)}%. Paste an item on the right to see the
                arithmetic.
              </>
            )}
          </p>
          <div className="row" style={{ gap: 6 }}>
            <span className="label">Key modifier multiplier</span>
            <span className="dim">×</span>
            <NumberField
              value={craft.keyMultiplier}
              min={1}
              step={0.5}
              width={60}
              placeholder={String(DEFAULT_KEY_MULTIPLIER)}
              onCommit={(keyMultiplier) => updateCraft(craft.id, { keyMultiplier })}
            />
            <InfoTip text="How much a landed key modifier multiplies the score. 3 means an item with the key mod scores as if it had three times the modifiers." />
          </div>
        </Panel>

        <Panel title="Try the rules">
          <PasteBox onItemText={onTrialPaste}>
            <span>Paste any item to see how it would grade. Nothing is saved.</span>
          </PasteBox>
          {trial && trialGrade && (
            <div className="mt stack">
              <div className="row">
                <span className="item-name">{trial.name ?? trial.fullName}</span>
                <GradePill grade={trialGrade} />
                {trialGrade.suggestedTierId && (
                  <span className="subtle">
                    → {craft.outcomeTiers.find((t) => t.id === trialGrade.suggestedTierId)?.name}
                  </span>
                )}
              </div>
              <GradeExplain grade={trialGrade} />
            </div>
          )}
        </Panel>
      </div>
    </>
  );
}

/** Resistances, attributes and speed are almost always suffixes; the rest defaults to prefix. */
export function guessAffix(template: string): "prefix" | "suffix" {
  return /Resistance|to (Strength|Dexterity|Intelligence|all Attributes)|Attack Speed|Cast Speed|Rarity|Accuracy|Critical|Light Radius|Stun|Ailment|Charm|Mana Regeneration|Life Regeneration/i.test(
    template,
  )
    ? "suffix"
    : "prefix";
}

type SortKey = "template" | "affix" | "buildPct";

/**
 * The desired-modifier table. Keyboard-first: ↑/↓ move within a column,
 * Tab from Build % returns to the add box, sorting is a click on a header.
 */
function DesiredModsTable({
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
        <col style={{ width: 60 }} />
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
            <InfoTip text="Share of researched builds using this modifier (poe.ninja). This is the basis of credit: a 90% mod at T1 is worth 0.9." />
          </th>
          <th>
            Key
            <InfoTip text="Build-defining modifier. Landing it multiplies the whole item's score." />
          </th>
          <th>Notes</th>
          <th />
        </tr>
      </thead>
      <tbody onKeyDown={moveFocusInColumn}>
        {sorted.map((m) => (
          <tr key={m.id}>
            <td className="mod">
              {m.template}
              {!m.statRef && (
                <span
                  className="dim"
                  title="Free text — matched on exact wording only"
                  style={{ marginLeft: 6, fontSize: 11 }}
                >
                  (free text)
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
              <button
                type="button"
                className={`btn btn--ghost btn--sm btn--icon ${m.key ? "gold-text" : ""}`}
                title={m.key ? "Key modifier — click to unflag" : "Flag as key modifier"}
                onClick={() => onPatch(m.id, { key: !m.key })}
              >
                <IconStar style={m.key ? { fill: "currentColor" } : undefined} />
              </button>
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
