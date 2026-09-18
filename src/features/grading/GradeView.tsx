import type { GradeResult } from "@/domain/entities";
import { Pill } from "@/ui/primitives";

export function gradeTone(g: GradeResult): "gain" | "gold" | "muted" | "loss" {
  if (g.maxScore === 0) return "muted";
  const f = g.score / g.maxScore;
  if (f >= 0.75) return "gain";
  if (f >= 0.4) return "gold";
  if (f > 0) return "muted";
  return "loss";
}

/** Compact grade: "Premium · 3.5/4 · T1×2". */
export function GradePill({ grade }: { grade: GradeResult | undefined }) {
  if (!grade) return <Pill tone="muted">ungraded</Pill>;
  const tiers = Object.entries(grade.tierCounts)
    .sort(([a], [b]) => Number(a) - Number(b))
    .map(([t, n]) => `T${t}×${n}`)
    .join(" ");
  return (
    <Pill
      tone={gradeTone(grade)}
      title={`Score ${grade.score} of ${grade.maxScore}${tiers ? ` · ${tiers}` : ""}`}
    >
      {grade.threshold ?? "—"} · {grade.score}/{grade.maxScore}
      {tiers && (
        <span className="dim" style={{ fontWeight: 400 }}>
          {tiers}
        </span>
      )}
    </Pill>
  );
}

/** Why an item scored what it did. */
export function GradeExplain({ grade }: { grade: GradeResult }) {
  return (
    <table className="table table--compact">
      <thead>
        <tr>
          <th>Wanted</th>
          <th>Affix</th>
          <th>Landed</th>
          <th className="r">Credit</th>
        </tr>
      </thead>
      <tbody>
        {grade.matches.map((m) => (
          <tr key={m.desiredId}>
            <td className="mod">{m.template}</td>
            <td>
              <Pill tone={m.affix}>{m.affix[0]?.toUpperCase()}</Pill>
            </td>
            <td>{m.tier !== undefined ? `T${m.tier}` : "?"}</td>
            <td className="r gain">
              {m.credit}
              {m.credit !== m.weight && <span className="dim"> / {m.weight}</span>}
            </td>
          </tr>
        ))}
        {grade.missed.map((m) => (
          <tr key={m.desiredId} className="dim">
            <td>{m.template}</td>
            <td>
              <Pill tone={m.affix}>{m.affix[0]?.toUpperCase()}</Pill>
            </td>
            <td>missed</td>
            <td className="r">0</td>
          </tr>
        ))}
        <tr>
          <td colSpan={3} className="label">
            Total{" "}
            {grade.extraCount > 0 && (
              <span className="dim">
                · {grade.extraCount} other mod{grade.extraCount === 1 ? "" : "s"}
              </span>
            )}
          </td>
          <td className="r">
            <b>{grade.score}</b> / {grade.maxScore}
          </td>
        </tr>
      </tbody>
    </table>
  );
}
