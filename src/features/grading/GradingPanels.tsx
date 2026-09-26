// The Grading explanation and "Try the rules": paste any item, see how a wish list grades it.
import { useCallback, useState } from "react";
import { navigate } from "@/app/router";
import type { Craft } from "@/domain/entities";
import { parseItemText } from "@/domain/item-text/parse";
import type { ParsedItem } from "@/domain/item-text/types";
import { PasteBox } from "@/ui/paste";
import { Panel } from "@/ui/primitives";
import { GradeExplain, GradePill } from "./GradeView";
import { gradeWithRules } from "./grade";
import type { WishList } from "./rules";
import { useGradingWeights } from "./weights.repo";

export function GradingPanels({
  craft,
  lists,
  initialList,
}: {
  craft: Craft;
  lists: WishList[];
  /** The build whose list to try first (the one just opened). */
  initialList?: string;
}) {
  const weights = useGradingWeights();
  const [trial, setTrial] = useState<ParsedItem>();
  const [explain, setExplain] = useState(false);
  const [listKey, setListKey] = useState(initialList ?? "");
  const list = lists.find((l) => (l.buildId ?? "") === listKey) ?? lists[0];
  const onTrialPaste = useCallback((text: string) => setTrial(parseItemText(text)), []);
  const trialGrade =
    trial && list
      ? gradeWithRules(
          { desiredMods: list.desiredMods, outcomeTiers: craft.outcomeTiers },
          trial,
          weights,
        )
      : undefined;
  const w = weights;

  return (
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
          A result's grade counts what landed by <b>class</b> — premium, good, okay, filler, trash —
          where the tier decides what a modifier really is: a T3 premium is a good, a T5 good is a
          filler.
          {explain && (
            <>
              {" "}
              Its <b>score</b> (used to suggest an outcome tier) is a sum of points: each landed
              modifier earns its class points (premium {w.classPoints.premium}, good{" "}
              {w.classPoints.good}, filler {w.classPoints.filler}) plus its build %, scaled by tier
              — T1 full, T2 {w.tierFactors[2]}, T3 {w.tierFactors[3]}, T4 {w.tierFactors[4]}, worse{" "}
              {w.tierFactorFloor}; no tier data {w.tierFactorUnknown}. A low roll nudges the tier
              toward the next one (a bottom-of-range T2 counts as a T2.5). Premiums together are
              worth more: two multiply their credits by {w.premiumSynergy[2]}, three by{" "}
              {w.premiumSynergy[3]}. Then the whole sum is multiplied by how many relevant prefixes
              and suffixes landed: three or fewer ×{w.relevantMultiplier[3]}, five ×
              {w.relevantMultiplier[5]}, six ×{w.relevantMultiplier[6]}. The game prints no tier on
              an implicit, so its roll is read against the same stat's <i>affix</i> ladder on that
              base — a ring's +30% Lightning Resistance is a T4 band, its +21 maximum Mana a T11 one
              — and graded there, but never as a premium and never counting toward the relevant
              count. With no affix counterpart to read, an implicit is filler. Paste an item on the
              right to see the arithmetic.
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

      <Panel
        title="Try the rules"
        right={
          lists.length > 1 && (
            <select
              className="input input--sm"
              value={listKey}
              title="Which wish list grades the pasted item"
              onChange={(e) => setListKey(e.target.value)}
            >
              {lists.map((l) => (
                <option key={l.buildId ?? ""} value={l.buildId ?? ""}>
                  {l.name}
                </option>
              ))}
            </select>
          )
        }
      >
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
  );
}
