import { useCallback, useMemo, useState } from "react";
import { newId } from "@/db/ids";
import type { Craft, DesiredModifier, GradeThreshold, Item } from "@/domain/entities";
import { parseItemText, toTemplate } from "@/domain/item-text/parse";
import type { ParsedItem } from "@/domain/item-text/types";
import { updateCraft } from "@/features/crafts/craft.repo";
import { setGrade } from "@/features/items/item.repo";
import { useLeague } from "@/features/settings/settings.repo";
import { buildTradeSearchUrl, knowledge } from "@/knowledge";
import { IconExternal, IconPlus, IconRefresh, IconX } from "@/ui/icons";
import { Autocomplete, InlineText, NumberField } from "@/ui/inputs";
import { PasteBox } from "@/ui/paste";
import { Empty, Panel, Pill, useKnowledge } from "@/ui/primitives";
import { useToast } from "@/ui/toast";
import { GradeExplain, GradePill } from "./GradeView";
import { gradeIsStale, gradeItem, gradeWithRules } from "./grade";

export function ResearchTab({ craft, items }: { craft: Craft; items: Item[] }) {
  const ready = useKnowledge();
  const league = useLeague();
  const toast = useToast();
  const [trial, setTrial] = useState<ParsedItem>();

  const stale = useMemo(
    () => items.filter((i) => i.result && gradeIsStale(craft, i.grade)),
    [items, craft],
  );

  const setMods = (desiredMods: DesiredModifier[]) => updateCraft(craft.id, { desiredMods });
  const setThresholds = (thresholds: GradeThreshold[]) => updateCraft(craft.id, { thresholds });

  const addMod = (template: string, statRef?: string) => {
    if (craft.desiredMods.some((m) => m.template === template)) return;
    setMods([
      ...craft.desiredMods,
      { id: newId(), template, statRef, affix: guessAffix(template), weight: 1 },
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

  const tradeUrl = useMemo(() => {
    if (!ready) return undefined;
    const ids = craft.desiredMods
      .map((m) => {
        const stat = m.statRef
          ? knowledge.statByTemplateText(m.statRef)
          : knowledge.statByTemplateText(m.template);
        return stat ? knowledge.tradeStatId(stat) : undefined;
      })
      .filter((x): x is string => !!x);
    return ids.length > 0
      ? buildTradeSearchUrl({ league, statIds: ids, rarity: "nonunique" })
      : undefined;
  }, [craft.desiredMods, league, ready]);

  const onTrialPaste = useCallback((text: string) => setTrial(parseItemText(text)), []);
  const trialGrade = trial ? gradeWithRules(craft, trial) : undefined;

  return (
    <>
      <Panel
        flourish
        title="Desired modifiers"
        right={
          <div className="row">
            {tradeUrl && (
              <a
                className="btn btn--sm"
                href={tradeUrl}
                target="_blank"
                rel="noreferrer"
                title="Trade search for items with every desired modifier"
              >
                <IconExternal /> Trade search
              </a>
            )}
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
                <th
                  className="r"
                  title="Points for landing it. 1 = full, 0.5 = desirable but off-build"
                >
                  Weight
                </th>
                <th className="r" title="Full credit at this tier or better; worse tiers earn less">
                  Want tier
                </th>
                <th
                  className="r"
                  title="Share of researched builds using it — justification, not a rule input"
                >
                  Builds %
                </th>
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
                      value={m.weight}
                      min={0}
                      step={0.5}
                      width={56}
                      onCommit={(v) => patchMod(m.id, { weight: v ?? 1 })}
                    />
                  </td>
                  <td className="r">
                    <NumberField
                      value={m.minTier}
                      min={1}
                      step={1}
                      width={56}
                      placeholder="any"
                      onCommit={(v) => patchMod(m.id, { minTier: v })}
                    />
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
        <Panel title="Quality thresholds">
          <p className="subtle" style={{ margin: "0 0 10px", fontSize: 12.5 }}>
            Cumulative bars on the score. An item's grade is the highest bar it clears.
          </p>
          {craft.thresholds.length === 0 && (
            <button
              type="button"
              className="btn btn--sm mb"
              onClick={() =>
                setThresholds([
                  { id: newId(), name: "Sellable", minScore: 1 },
                  { id: newId(), name: "Good", minScore: 2 },
                  { id: newId(), name: "Premium", minScore: 3 },
                ])
              }
            >
              Use defaults (Sellable 1 · Good 2 · Premium 3)
            </button>
          )}
          <div className="stack" style={{ gap: 6 }}>
            {[...craft.thresholds]
              .sort((a, b) => a.minScore - b.minScore)
              .map((t) => (
                <div key={t.id} className="row">
                  <InlineText
                    value={t.name}
                    onCommit={(name) =>
                      setThresholds(
                        craft.thresholds.map((x) => (x.id === t.id ? { ...x, name } : x)),
                      )
                    }
                    className="grow"
                  />
                  <span className="dim">score ≥</span>
                  <NumberField
                    value={t.minScore}
                    min={0}
                    step={0.5}
                    width={60}
                    onCommit={(v) =>
                      setThresholds(
                        craft.thresholds.map((x) =>
                          x.id === t.id ? { ...x, minScore: v ?? 0 } : x,
                        ),
                      )
                    }
                  />
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm btn--icon"
                    title="Remove"
                    onClick={() => setThresholds(craft.thresholds.filter((x) => x.id !== t.id))}
                  >
                    <IconX />
                  </button>
                </div>
              ))}
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() =>
                setThresholds([
                  ...craft.thresholds,
                  {
                    id: newId(),
                    name: "New tier",
                    minScore: (craft.thresholds.at(-1)?.minScore ?? 0) + 1,
                  },
                ])
              }
            >
              <IconPlus /> Threshold
            </button>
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
