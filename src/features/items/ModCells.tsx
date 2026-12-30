// The cells beside a modifier: its roll, its grade, its points, and the sums under them.
import type { GradeMatch, GradeResult } from "@/domain/grade";
import { ClassCell } from "@/features/grading/ClassPicker";
import type { ModPoints } from "@/features/pricing/points";
import { partsText, roundPoints } from "@/features/pricing/score";

/**
 * The columns a modifier line carries beyond the game's own text — its roll
 * within the tier, and (when the grade counted it) its class and the credit
 * it earned. Shared by the result view and the capture history so the two
 * read the same. A filled credit *is* the "wanted" flag: a line without one
 * contributes nothing to the score.
 */

/** The grade's match for a line, by where it sits in the capture. */
export function matchFor(
  grade: GradeResult | undefined,
  kind: "implicit" | "explicit",
  index: number,
): GradeMatch | undefined {
  return grade?.matches.find(
    (m) => (m.landedAffix === "implicit") === (kind === "implicit") && m.modifierIndex === index,
  );
}

/** How far up its range the roll sits (0–1), as a bar and a percentage. Empty without a range. */
export function RollCell({ roll }: { roll: number | undefined }) {
  if (roll === undefined) return <span className="roll" />;
  const pct = Math.round(roll * 100);
  return (
    <span className="roll" title={`${pct}% of the way from the tier's minimum to its maximum roll`}>
      <span className="bar">
        <span className="bar__fill" style={{ width: `${pct}%`, display: "block" }} />
      </span>
      <span className="dim num">{pct}%</span>
    </span>
  );
}

/**
 * Class and credit. `delta` (history) signs the credit by what the capture
 * did: +N for a wanted line that arrived, −N for one that left, the change
 * for a re-roll. Blank cells keep the columns when nothing matched.
 */
export function CreditCells({
  match,
  delta,
}: {
  match?: GradeMatch;
  delta?: "added" | "removed" | number;
}) {
  if (!match) return <EmptyCells />;
  const n = delta === "added" ? match.credit : delta === "removed" ? -match.credit : delta;
  const tone = n === undefined ? "gain" : n > 0 ? "gain" : n < 0 ? "loss" : "dim";
  const text =
    n === undefined || n === 0 ? String(match.credit) : `${n > 0 ? "+" : "−"}${Math.abs(n)}`;
  return (
    <>
      <span className="r">
        <ClassCell m={match} />
      </span>
      <span
        className={`num r ${tone}`}
        title={
          delta === "removed"
            ? "The grade had counted this one; its credit left with it"
            : `Wanted: ${match.basePoints} (class${match.buildPct !== undefined ? ` + ${match.buildPct}% of builds` : ""}) × tier factor ${match.tierFactor}`
        }
      >
        {text}
      </span>
    </>
  );
}

/** What a line is worth to a build, by its weights; signed in the history like a credit. */
export function PointCell({
  points,
  delta,
}: {
  points: ModPoints | undefined;
  delta?: "added" | "removed" | number;
}) {
  if (!points) return <span />;
  const n = delta === "added" ? points.points : delta === "removed" ? -points.points : delta;
  const shown = n === undefined ? points.points : roundPoints(n);
  const tone = shown > 0 ? "gain" : shown < 0 ? "loss" : "dim";
  const sign = shown < 0 ? "−" : n === undefined || shown === 0 ? "" : "+";
  return (
    <span
      className={`num r ${tone}`}
      title={partsText(points.parts) || "Not one of the build's weights"}
    >
      {sign}
      {Math.abs(shown)}
    </span>
  );
}

export function EmptyCells() {
  return (
    <>
      <span />
      <span />
    </>
  );
}

/**
 * The sums closing their columns. The grade's is its credits, then the
 * synergy and relevant-count multipliers, named beside it; the weights'
 * counts a pair's extra in each of its lines already.
 */
export function TotalRow({
  grade,
  sum,
  guessed = 0,
  after,
}: {
  grade?: GradeResult;
  /** By a build's weights. */
  sum?: number;
  /** What the estimates come to, kept out of the sum. */
  guessed?: number;
  /** Columns that follow. */
  after: number;
}) {
  const notes: string[] = [];
  if (grade) {
    const { premiumSynergy: synergy = 1, relevantMultiplier: relevant = 1 } = grade;
    if (synergy !== 1) notes.push(`${grade.counts.premium} premium together ×${synergy}`);
    if (relevant !== 1) notes.push(`${grade.relevantCount} relevant ×${relevant}`);
  }
  if (guessed > 0) notes.push(`≈${Math.round(guessed)} more no weight covers`);
  const subtotal = grade?.matches.reduce((s, m) => s + m.credit, 0);
  return (
    <div className="mod-list__total">
      <span
        className="label r mod-list__wide"
        title={grade && `Credits: ${subtotal}${notes.length ? `; ${notes.join(", ")}` : ""}`}
      >
        {sum === undefined ? "Score " : ""}
        <span className="dim" style={{ textTransform: "none", letterSpacing: 0 }}>
          {notes.join(" · ")}
        </span>
      </span>
      {grade && (
        <>
          <span />
          <b className="num r gain">{grade.score}</b>
        </>
      )}
      {sum !== undefined && (
        <b
          className="num r gain"
          title="Your weights, a pair's extra included. The trade site shows about the same sum on the search Check opens"
        >
          {sum}
        </b>
      )}
      {after > 0 && <span style={{ gridColumn: `span ${after}` }} />}
    </div>
  );
}
