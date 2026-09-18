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

/** Compact grade: "★ 3 good · 4.2" with the tier spread on hover. */
export function GradePill({ grade }: { grade: GradeResult | undefined }) {
  if (!grade) return <Pill tone="muted">ungraded</Pill>;
  const tiers = Object.entries(grade.tierCounts)
    .sort(([a], [b]) => Number(a) - Number(b))
    .map(([t, n]) => `T${t}×${n}`)
    .join(" ");
  return (
    <Pill
      tone={gradeTone(grade)}
      title={`${grade.goodCount} desired mods at T1/T2${grade.keyPresent ? ", key modifier present" : ""} · score ${grade.score} of ${grade.maxScore}${tiers ? ` · ${tiers}` : ""}`}
    >
      {grade.keyPresent && <span title="Key modifier landed">★</span>}
      {grade.goodCount} good
      <span className="dim" style={{ fontWeight: 400 }}>
        · {grade.score}
      </span>
    </Pill>
  );
}

/**
 * Why an item scored what it did: the per-mod arithmetic, then the key
 * multiplier (recovered from the grade itself, so it matches what was applied).
 */
export function GradeExplain({ grade }: { grade: GradeResult }) {
  const subtotal = grade.matches.reduce((s, m) => s + m.credit, 0);
  const mult =
    grade.keyPresent && subtotal > 0 ? Math.round((grade.score / subtotal) * 100) / 100 : 1;
  return (
    <table className="table table--compact">
      <thead>
        <tr>
          <th>Wanted</th>
          <th>Affix</th>
          <th>Landed</th>
          <th className="r" title="Build usage share">
            Build %
          </th>
          <th className="r" title="Tier factor">
            × tier
          </th>
          <th className="r">Credit</th>
        </tr>
      </thead>
      <tbody>
        {grade.matches.map((m) => (
          <tr key={m.desiredId}>
            <td className="mod">
              {m.key && (
                <span className="gold-text" title="Key modifier">
                  ★{" "}
                </span>
              )}
              {m.template}
            </td>
            <td>
              <Pill tone={m.affix} size="xs">
                {m.affix[0]?.toUpperCase()}
              </Pill>
            </td>
            <td className={m.tier !== undefined && m.tier <= 2 ? "gain" : ""}>
              {m.tier !== undefined ? `T${m.tier}` : "?"}
            </td>
            <td className="r num">{Math.round(m.desirability * 100)}%</td>
            <td className="r num">{m.tierFactor}</td>
            <td className="r gain num">{m.credit}</td>
          </tr>
        ))}
        {grade.missed.map((m) => (
          <tr key={m.desiredId} className="dim">
            <td>{m.template}</td>
            <td>
              <Pill tone={m.affix} size="xs">
                {m.affix[0]?.toUpperCase()}
              </Pill>
            </td>
            <td>missed</td>
            <td />
            <td />
            <td className="r">0</td>
          </tr>
        ))}
        {grade.keyPresent && (
          <tr>
            <td colSpan={5} className="label">
              Key modifier landed
            </td>
            <td className="r num">× {mult}</td>
          </tr>
        )}
        <tr>
          <td colSpan={5} className="label">
            Score{" "}
            {grade.extraCount > 0 && (
              <span className="dim">
                · {grade.extraCount} other mod{grade.extraCount === 1 ? "" : "s"}
              </span>
            )}
          </td>
          <td className="r num">
            <b>{grade.score}</b> <span className="dim">/ {grade.maxScore}</span>
            {grade.keyPresent && subtotal > 0 && (
              <span className="dim" title="Before the key multiplier">
                {" "}
                ({Math.round(subtotal * 1000) / 1000})
              </span>
            )}
          </td>
        </tr>
      </tbody>
    </table>
  );
}
