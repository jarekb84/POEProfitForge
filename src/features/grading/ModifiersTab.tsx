import { useCallback, useMemo, useRef, useState } from "react";
import { navigate } from "@/app/router";
import { newId } from "@/db/ids";
import type { Craft, DesiredModifier, Item, Variant } from "@/domain/entities";
import { parseItemText, toTemplate } from "@/domain/item-text/parse";
import type { ParsedItem } from "@/domain/item-text/types";
import { updateCraft } from "@/features/crafts/craft.repo";
import { LinksBar } from "@/features/crafts/LinksBar";
import { setGrade } from "@/features/items/item.repo";
import { knowledge } from "@/knowledge";
import { useKnowledge } from "@/knowledge/ready";
import { Autocomplete } from "@/ui/autocomplete";
import { IconRefresh } from "@/ui/icons";
import { PasteBox } from "@/ui/paste";
import { Empty, Panel } from "@/ui/primitives";
import { useToast } from "@/ui/toast";
import { DesiredModsTable, guessAffix } from "./DesiredModsTable";
import { GradeExplain, GradePill } from "./GradeView";
import { gradeIsStale, gradeItem, gradeWithRules } from "./grade";
import { rulesFor } from "./rules";
import { SeedFromBase } from "./SeedFromBase";
import { useGradingWeights } from "./weights.repo";

export function ModifiersTab({
  craft,
  variants,
  items,
}: {
  craft: Craft;
  variants: Variant[];
  items: Item[];
}) {
  const ready = useKnowledge();
  const toast = useToast();
  const weights = useGradingWeights();
  const [trial, setTrial] = useState<ParsedItem>();
  const [explain, setExplain] = useState(false);

  // Each item is graded by its variant's wish list.
  const rulesOf = useMemo(() => {
    const byId = new Map(variants.map((v) => [v.id, v]));
    return (item: Item) => rulesFor(craft, byId.get(item.variantId));
  }, [craft, variants]);
  const stale = useMemo(
    () => items.filter((i) => i.result && gradeIsStale(rulesOf(i), i.grade, weights)),
    [items, rulesOf, weights],
  );

  const setMods = (desiredMods: DesiredModifier[]) => updateCraft(craft.id, { desiredMods });
  // Keyboard flow: pick a modifier → focus lands on its Build % → Tab returns here.
  const addBox = useRef<HTMLInputElement>(null);
  const [focusId, setFocusId] = useState<string>();

  const addMod = (template: string, statRef?: string) => {
    if (craft.desiredMods.some((m) => m.template === template)) return;
    const id = newId();
    setFocusId(id);
    setMods([
      ...craft.desiredMods,
      { id, template, statRef, affix: guessAffix(template), class: "good" },
    ]);
  };

  const patchMod = (id: string, patch: Partial<DesiredModifier>) =>
    setMods(craft.desiredMods.map((m) => (m.id === id ? { ...m, ...patch } : m)));

  const regrade = async () => {
    let n = 0;
    for (const it of stale) {
      if (!it.result) continue;
      await setGrade(it.id, gradeItem(rulesOf(it), it.result, weights));
      n++;
    }
    toast.notify(`Re-graded ${n} item${n === 1 ? "" : "s"}.`);
  };

  const onTrialPaste = useCallback((text: string) => setTrial(parseItemText(text)), []);
  const trialGrade = trial ? gradeWithRules(craft, trial, weights) : undefined;
  const w = weights;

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
        <div className="mt">
          <SeedFromBase
            items={items}
            existing={craft.desiredMods}
            onSeed={(rows) => setMods([...craft.desiredMods, ...rows])}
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
            A result's grade counts what landed by <b>class</b> — premium, good, okay, filler, trash
            — where the tier decides what a modifier really is: a T3 premium is a good, a T5 good is
            a filler.
            {explain && (
              <>
                {" "}
                Its <b>score</b> (used to suggest an outcome tier) is a sum of points: each landed
                modifier earns its class points (premium {w.classPoints.premium}, good{" "}
                {w.classPoints.good}, filler {w.classPoints.filler}) plus its build %, scaled by
                tier — T1 full, T2 {w.tierFactors[2]}, T3 {w.tierFactors[3]}, T4 {w.tierFactors[4]},
                worse {w.tierFactorFloor}; no tier data {w.tierFactorUnknown}. A low roll nudges the
                tier toward the next one (a bottom-of-range T2 counts as a T2.5). Premiums together
                are worth more: two multiply their credits by {w.premiumSynergy[2]}, three by{" "}
                {w.premiumSynergy[3]}. Then the whole sum is multiplied by how many relevant
                prefixes and suffixes landed: three or fewer ×{w.relevantMultiplier[3]}, five ×
                {w.relevantMultiplier[5]}, six ×{w.relevantMultiplier[6]}. The game prints no tier
                on an implicit, so its roll is read against the same stat's <i>affix</i> ladder on
                that base — a ring's +30% Lightning Resistance is a T4 band, its +21 maximum Mana a
                T11 one — and graded there, but never as a premium and never counting toward the
                relevant count. With no affix counterpart to read, an implicit is filler. Paste an
                item on the right to see the arithmetic.
              </>
            )}
          </p>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => navigate({ view: "settings" })}
            title="The class points, tier factors and multipliers are global — tune them on Settings"
          >
            Tune the numbers on Settings →
          </button>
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
