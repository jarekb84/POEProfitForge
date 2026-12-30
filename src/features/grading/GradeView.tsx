// A grade shown: as a pill, as a column's figure, and explained modifier by modifier.
import { useState } from "react";
import { EFFECTIVE_CLASSES } from "@/domain/craft";
import type { GradeMatch, GradeResult } from "@/domain/grade";
import { RollCell } from "@/features/items/ModCells";
import { IconChevron } from "@/ui/icons";
import { Pill, SlotPill } from "@/ui/primitives";
import { ClassCell, ClassMark } from "./ClassPicker";
import { isClassGrade } from "./grade";

/** Premium + good + okay: the modifiers that make an item, the pill's tone. */
function solidCount(g: GradeResult): number {
  return g.counts.premium + g.counts.good + g.counts.okay;
}

/** Tone follows the okay-or-better count: 4 gold, 5 green, 6 the unique orange. */
function gradeTone(g: GradeResult): "prime" | "gain" | "gold" | "muted" | "loss" {
  if (!isClassGrade(g)) return "muted";
  const n = solidCount(g);
  if (n >= 6) return "prime";
  if (n >= 5) return "gain";
  if (n >= 4) return "gold";
  if (g.matches.length > 0) return "muted";
  return "loss";
}

/** What landed, in words, for a hover. */
function gradeTitle(grade: GradeResult): string {
  const tiers = tierCountsText(grade.tierCounts);
  const summary = EFFECTIVE_CLASSES.filter((c) => grade.counts[c] > 0)
    .map((c) => `${grade.counts[c]} ${c}`)
    .join(", ");
  return `${summary || "nothing wanted landed"} · ${grade.relevantCount} relevant · score ${grade.score}${tiers ? ` · ${tiers}` : ""}`;
}

/** For a column headed "Grade": the number, the class counts small under it. */
export function GradeStack({ grade }: { grade: GradeResult | undefined }) {
  if (!grade || !isClassGrade(grade)) return <GradePill grade={grade} />;
  return (
    <span className="grade-stack" title={gradeTitle(grade)}>
      <b className={`num grade-stack__score grade-stack__score--${gradeTone(grade)}`}>
        {grade.score}
      </b>
      <span className="grade-stack__counts">
        {EFFECTIVE_CLASSES.filter((c) => grade.counts[c] > 0).map((c) => (
          <ClassMark key={c} cls={c} count={grade.counts[c]} />
        ))}
      </span>
    </span>
  );
}

/** Compact grade: "P2 G1 F1 · 240" with the tier spread on hover. */
export function GradePill({ grade }: { grade: GradeResult | undefined }) {
  if (!grade) return <Pill tone="muted">ungraded</Pill>;
  if (!isClassGrade(grade))
    return (
      <Pill
        tone="muted"
        title="Graded before modifier classes existed — re-grade on the Modifiers tab"
      >
        ↻ stale · {grade.score}
      </Pill>
    );
  return (
    <Pill tone={gradeTone(grade)} title={gradeTitle(grade)}>
      {EFFECTIVE_CLASSES.filter((c) => grade.counts[c] > 0).map((c) => (
        <ClassMark key={c} cls={c} count={grade.counts[c]} />
      ))}
      {grade.matches.length === 0 && <span className="dim">nothing</span>}
      <span className="dim" style={{ fontWeight: 400 }}>
        · {grade.score}
      </span>
    </Pill>
  );
}

/** "T1×2 T3×1 impl×1" — matched mods by tier, best first; implicits (no tier) last. */
function tierCountsText(counts: Record<string, number>): string {
  const order = (k: string) => (k === "implicit" ? 1000 : k === "?" ? 999 : Number(k));
  return Object.entries(counts)
    .sort(([a], [b]) => order(a) - order(b))
    .map(([t, n]) => `${t === "implicit" ? "impl" : `T${t}`}×${n}`)
    .join(" ");
}

/** "T2.3" — the tier, nudged by how low the roll sat in its range; an implicit by its roll alone. */
function landedText(m: GradeMatch): string {
  if (m.effectiveTier === undefined) return "?";
  if (Number.isInteger(m.effectiveTier)) return `T${m.effectiveTier}`;
  return `T${m.effectiveTier.toFixed(1)}`;
}

function landedTitle(m: GradeMatch): string | undefined {
  if (m.landedAffix !== "implicit") return undefined;
  if (m.impliedTier) {
    return `The game prints no tier on an implicit. This roll sits in the T${m.impliedTier.tier} of ${m.impliedTier.of} affix band on this base — ${m.impliedTier.text} — and is graded there, but an implicit is never a premium.`;
  }
  return m.effectiveTier === undefined
    ? "Implicit without a roll range — no tier to read"
    : "Implicit with no affix counterpart on this base — nothing places it, so it counts as filler";
}

/**
 * Why an item scored what it did: the per-mod arithmetic for what landed,
 * then the synergy and relevant-count multipliers as they were applied.
 * Misses are a count until asked for.
 */
export function GradeExplain({ grade }: { grade: GradeResult }) {
  const [showMissed, setShowMissed] = useState(false);
  const premiumCredit = grade.matches
    .filter((m) => m.effectiveClass === "premium")
    .reduce((s, m) => s + m.credit, 0);
  const subtotal = grade.matches.reduce((s, m) => s + m.credit, 0);
  const synergy = grade.premiumSynergy ?? 1;
  const relevant = grade.relevantMultiplier ?? 1;
  return (
    <table className="table table--compact explain">
      <thead>
        <tr>
          <th>Wanted</th>
          <th title="Configured class → what it is at the landed tier">Class</th>
          <th title="Where the stat landed: prefix, suffix or implicit">Slot</th>
          <th title="Tier it landed at, nudged toward the next tier by a low roll">Landed</th>
          <th title="Where the roll sits in its tier's range">Roll</th>
          <th className="r" title="Class points + build usage share">
            Base
          </th>
          <th className="r" title="Tier factor at the landed (roll-adjusted) tier">
            × tier
          </th>
          <th className="r" title="Base × tier factor, as points">
            Credit
          </th>
        </tr>
      </thead>
      <tbody>
        {grade.matches.map((m) => (
          // A wish can land twice; the slot it landed in is what makes it one row.
          <tr key={`${m.desiredId}:${m.landedAffix ?? "?"}:${m.modifierIndex}`}>
            <td className="mod">{m.template}</td>
            <td>
              <ClassCell m={m} />
            </td>
            <td>
              <SlotPill slot={m.landedAffix ?? m.affix} />
            </td>
            <td className="num" title={landedTitle(m)}>
              {landedText(m)}
            </td>
            <td>
              <RollCell roll={m.roll} />
            </td>
            <td
              className="r num"
              title={
                m.buildPct !== undefined
                  ? `${m.basePoints - m.buildPct} class points + ${m.buildPct}% of builds`
                  : "Class points; no build % entered"
              }
            >
              {m.basePoints}
            </td>
            <td className="r num">{m.tierFactor}</td>
            <td className="r gain num">{m.credit}</td>
          </tr>
        ))}
        {grade.missed.length > 0 && (
          <tr className="explain__missed">
            <td colSpan={8}>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => setShowMissed((s) => !s)}
                style={{ padding: "0 4px" }}
              >
                <IconChevron style={showMissed ? { transform: "rotate(90deg)" } : undefined} />
                {grade.missed.length} wanted, not on the item
              </button>
            </td>
          </tr>
        )}
        {showMissed &&
          grade.missed.map((m) => (
            <tr key={m.desiredId} className="dim">
              <td>{m.template}</td>
              <td />
              <td>
                <SlotPill slot={m.affix} />
              </td>
              <td>missed</td>
              <td />
              <td />
              <td />
              <td className="r">0</td>
            </tr>
          ))}
        {synergy !== 1 && (
          <tr>
            <td colSpan={7} className="label">
              {grade.counts.premium} premium together{" "}
              <span className="dim">
                · {premiumCredit} × {synergy}
              </span>
            </td>
            <td className="r num">+{Math.round(premiumCredit * (synergy - 1))}</td>
          </tr>
        )}
        {relevant !== 1 && (
          <tr>
            <td
              colSpan={7}
              className="label"
              title="Prefixes and suffixes only; the implicit does not count"
            >
              {grade.relevantCount} relevant modifier{grade.relevantCount === 1 ? "" : "s"}
            </td>
            <td className="r num">× {relevant}</td>
          </tr>
        )}
        <tr>
          <td colSpan={7} className="label">
            Score{" "}
            {grade.extraCount > 0 && (
              <span className="dim">
                · {grade.extraCount} unlisted mod{grade.extraCount === 1 ? "" : "s"} (trash)
              </span>
            )}
          </td>
          <td className="r num">
            <b>{grade.score}</b>
            {grade.score !== subtotal && (
              <span className="dim" title="Sum of the credits before the multipliers">
                {" "}
                ({subtotal})
              </span>
            )}
          </td>
        </tr>
      </tbody>
    </table>
  );
}
