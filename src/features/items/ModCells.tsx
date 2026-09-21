import type { GradeMatch, GradeResult } from "@/domain/entities";

/**
 * The columns a modifier line carries beyond the game's own text — its roll
 * within the tier, and (when the grade counted it) its build share and the
 * credit it earned. Shared by the result view and the capture history so
 * the two read the same. A filled credit *is* the "wanted" flag: a line
 * without one contributes nothing to the score.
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
 * Build share and credit. `delta` (history) signs the credit by what the
 * capture did: +N for a wanted line that arrived, −N for one that left, the
 * change for a re-roll. Blank cells keep the columns when nothing matched.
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
      <span className="num r dim" title="Share of builds using this modifier">
        {Math.round(match.desirability * 100)}%
      </span>
      <span
        className={`num r ${tone}`}
        title={
          delta === "removed"
            ? "The grade had counted this one; its credit left with it"
            : `Wanted: build % × tier factor ${match.tierFactor} at the landed tier${match.key ? " · key modifier" : ""}`
        }
      >
        {match.key && (
          <span className="gold-text" title="Key modifier">
            ★
          </span>
        )}
        {text}
      </span>
    </>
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

/** The score, closing the credit column: Σ credit, × the key multiplier when one landed. */
export function ScoreRow({ grade }: { grade: GradeResult }) {
  const subtotal = grade.matches.reduce((s, m) => s + m.credit, 0);
  const mult =
    grade.keyPresent && subtotal > 0 ? Math.round((grade.score / subtotal) * 100) / 100 : 1;
  return (
    <div className="mod-list__total">
      <span className="label r" title="Sum of the credits above">
        Score
        {grade.keyPresent && (
          <span className="gold-text" title={`Key modifier landed: ${subtotal} × ${mult}`}>
            {" "}
            ★×{mult}
          </span>
        )}
      </span>
      <b className="num r gain">{grade.score}</b>
    </div>
  );
}
