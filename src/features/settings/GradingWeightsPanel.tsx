// Settings → Grading: every number the score runs on, global, one row each.
import type { ReactNode } from "react";
import type { ModifierClass } from "@/domain/entities";
import { ClassMark } from "@/features/grading/ClassPicker";
import { DEFAULT_WEIGHTS, type GradingWeights } from "@/features/grading/weights";
import {
  resetGradingWeights,
  setGradingWeights,
  useGradingWeights,
} from "@/features/grading/weights.repo";
import { NumberField } from "@/ui/inputs";
import { InfoTip, Panel } from "@/ui/primitives";

export function GradingWeightsPanel() {
  const w = useGradingWeights();
  const patch = (p: Partial<GradingWeights>) => setGradingWeights({ ...w, ...p });
  const isDefault = JSON.stringify(w) === JSON.stringify(DEFAULT_WEIGHTS);

  const classField = (cls: Exclude<ModifierClass, "trash">) => (
    <Field key={cls} label={<ClassMark cls={cls} title={cls} />}>
      <NumberField
        value={w.classPoints[cls]}
        min={0}
        step={5}
        width={64}
        onCommit={(v) =>
          patch({ classPoints: { ...w.classPoints, [cls]: v ?? DEFAULT_WEIGHTS.classPoints[cls] } })
        }
      />
    </Field>
  );
  const tierField = (t: number) => (
    <Field key={t} label={`T${t}`}>
      <NumberField
        value={w.tierFactors[t]}
        min={0}
        step={0.05}
        width={64}
        onCommit={(v) =>
          patch({
            tierFactors: { ...w.tierFactors, [t]: v ?? DEFAULT_WEIGHTS.tierFactors[t] ?? 1 },
          })
        }
      />
    </Field>
  );
  const ladderField = (key: "premiumSynergy" | "relevantMultiplier", n: number, label: string) => (
    <Field key={n} label={label}>
      <NumberField
        value={w[key][n]}
        min={0}
        step={0.05}
        width={64}
        onCommit={(v) => patch({ [key]: { ...w[key], [n]: v ?? DEFAULT_WEIGHTS[key][n] ?? 1 } })}
      />
    </Field>
  );

  return (
    <Panel
      title="Grading"
      right={
        !isDefault && (
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={resetGradingWeights}
            title="Back to the defaults"
          >
            Reset
          </button>
        )
      }
    >
      <div className="stack">
        <p className="subtle" style={{ margin: 0, fontSize: 12.5 }}>
          A landed modifier earns <b>(class points + build %) × tier factor</b>. These apply to
          every craft; changing one makes every grade stale, and each craft's research tab offers to
          re-grade.
        </p>
        <Row
          label="Class points"
          tip="What a modifier starts from before its build % is added. Trash is always 0."
        >
          {(["premium", "good", "filler"] as const).map(classField)}
        </Row>
        <Row
          label="Tier factor"
          tip="Scales the points by the tier landed at. Tiers past T4 get the floor; a paste without tier data gets the unknown value. A low roll interpolates toward the next tier."
        >
          {[1, 2, 3, 4].map(tierField)}
          <Field label="worse">
            <NumberField
              value={w.tierFactorFloor}
              min={0}
              step={0.05}
              width={64}
              onCommit={(v) => patch({ tierFactorFloor: v ?? DEFAULT_WEIGHTS.tierFactorFloor })}
            />
          </Field>
          <Field label="unknown">
            <NumberField
              value={w.tierFactorUnknown}
              min={0}
              step={0.05}
              width={64}
              onCommit={(v) => patch({ tierFactorUnknown: v ?? DEFAULT_WEIGHTS.tierFactorUnknown })}
            />
          </Field>
        </Row>
        <Row
          label="Class bands"
          tip="A modifier keeps its class through the first band, then drops one step per band (premium → good → okay → filler). Past the last band it is filler whatever it was filed as. The roll nudges the tier as usual."
        >
          <Field label="full to T">
            <NumberField
              value={w.fullBandTier}
              min={1}
              step={1}
              width={64}
              onCommit={(v) => patch({ fullBandTier: v ?? DEFAULT_WEIGHTS.fullBandTier })}
            />
          </Field>
          <Field label="one step to T">
            <NumberField
              value={w.midBandTier}
              min={1}
              step={1}
              width={64}
              onCommit={(v) => patch({ midBandTier: v ?? DEFAULT_WEIGHTS.midBandTier })}
            />
          </Field>
          <Field label="two steps to T">
            <NumberField
              value={w.lowBandTier}
              min={1}
              step={1}
              width={64}
              onCommit={(v) => patch({ lowBandTier: v ?? DEFAULT_WEIGHTS.lowBandTier })}
            />
          </Field>
        </Row>
        <Row
          label="Premiums together"
          tip="Multiplies every premium's credit by how many landed as premium (T1/T2). Three or more share the last value."
        >
          {ladderField("premiumSynergy", 1, "×1 premium")}
          {ladderField("premiumSynergy", 2, "×2")}
          {ladderField("premiumSynergy", 3, "×3+")}
        </Row>
        <Row
          label="Relevant count"
          tip="Multiplies the whole score by how many non-trash prefixes and suffixes landed — the implicit does not count. Three or fewer share the first value, six or more the last."
        >
          {ladderField("relevantMultiplier", 3, "≤3")}
          {ladderField("relevantMultiplier", 4, "4")}
          {ladderField("relevantMultiplier", 5, "5")}
          {ladderField("relevantMultiplier", 6, "6+")}
        </Row>
      </div>
    </Panel>
  );
}

function Row({ label, tip, children }: { label: string; tip: string; children: ReactNode }) {
  return (
    <div className="row row--wrap" style={{ gap: 10, alignItems: "baseline" }}>
      <span className="label" style={{ minWidth: 130 }}>
        {label}
        <InfoTip text={tip} />
      </span>
      {children}
    </div>
  );
}

function Field({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <span className="row" style={{ gap: 4 }}>
      <span className="dim" style={{ fontSize: 12 }}>
        {label}
      </span>
      {children}
    </span>
  );
}
