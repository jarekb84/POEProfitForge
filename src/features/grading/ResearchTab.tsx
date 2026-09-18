import { useCallback, useMemo, useState } from "react";
import { newId } from "@/db/ids";
import type { Craft, DesiredModifier, Item } from "@/domain/entities";
import { parseItemText, toTemplate } from "@/domain/item-text/parse";
import type { ParsedItem } from "@/domain/item-text/types";
import { updateCraft } from "@/features/crafts/craft.repo";
import { LinksBar } from "@/features/crafts/LinksBar";
import { setGrade } from "@/features/items/item.repo";
import { knowledge } from "@/knowledge";
import { IconRefresh, IconStar, IconX } from "@/ui/icons";
import { Autocomplete, InlineText, NumberField } from "@/ui/inputs";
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
  TIER_FACTORS,
} from "./grade";

export function ResearchTab({ craft, items }: { craft: Craft; items: Item[] }) {
  const ready = useKnowledge();
  const toast = useToast();
  const [trial, setTrial] = useState<ParsedItem>();

  const stale = useMemo(
    () => items.filter((i) => i.result && gradeIsStale(craft, i.grade)),
    [items, craft],
  );

  const setMods = (desiredMods: DesiredModifier[]) => updateCraft(craft.id, { desiredMods });

  const addMod = (template: string, statRef?: string) => {
    if (craft.desiredMods.some((m) => m.template === template)) return;
    setMods([
      ...craft.desiredMods,
      { id: newId(), template, statRef, affix: guessAffix(template) },
    ]);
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
          <table className="table">
            <thead>
              <tr>
                <th>Modifier</th>
                <th>Affix</th>
                <th className="r" title="Share of researched builds using it — the basis of credit">
                  Build %
                </th>
                <th title="Build-defining: landing it multiplies the item's score">Key</th>
                <th>Notes</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {craft.desiredMods.map((m) => (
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
                      title="Toggle prefix / suffix"
                      onClick={() =>
                        patchMod(m.id, { affix: m.affix === "prefix" ? "suffix" : "prefix" })
                      }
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
                      onCommit={(v) => patchMod(m.id, { buildPct: v })}
                    />
                  </td>
                  <td>
                    <button
                      type="button"
                      className={`btn btn--ghost btn--sm btn--icon ${m.key ? "gold-text" : ""}`}
                      title={m.key ? "Key modifier — click to unflag" : "Flag as key modifier"}
                      onClick={() => patchMod(m.id, { key: !m.key })}
                    >
                      <IconStar style={m.key ? { fill: "currentColor" } : undefined} />
                    </button>
                  </td>
                  <td>
                    <InlineText
                      value={m.notes ?? ""}
                      placeholder="…"
                      className="subtle"
                      onCommit={(notes) => patchMod(m.id, { notes })}
                    />
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm btn--icon"
                      title="Remove"
                      onClick={() => setMods(craft.desiredMods.filter((x) => x.id !== m.id))}
                    >
                      <IconX />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div className="mt">
          <Autocomplete<{ ref: string }>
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
        <Panel title="How grading works">
          <p className="subtle" style={{ margin: "0 0 10px", fontSize: 12.5 }}>
            A result's grade is <b>how many desired modifiers landed at T1/T2</b>, with a ★ when a
            key modifier is among them. Its <b>score</b> (used to suggest an outcome tier) adds up
            each landed modifier's build % scaled by tier — T1 full, T2 {TIER_FACTORS[2]}, T3{" "}
            {TIER_FACTORS[3]}, T4 {TIER_FACTORS[4]}, worse {TIER_FACTOR_FLOOR} — and is multiplied
            when a key modifier lands. Unknown build % counts as{" "}
            {Math.round(DEFAULT_DESIRABILITY * 100)}%.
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
