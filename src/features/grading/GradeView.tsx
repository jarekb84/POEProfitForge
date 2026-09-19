import { useState } from "react";
import type { GradeMatch, GradeResult } from "@/domain/entities";
import { IconChevron } from "@/ui/icons";
import { Pill } from "@/ui/primitives";

/** Tone follows the good-mod count; the theoretical max score is never reachable. */
export function gradeTone(g: GradeResult): "gain" | "gold" | "muted" | "loss" {
  if (g.keyPresent || g.goodCount >= 4) return "gain";
  if (g.goodCount >= 2) return "gold";
  if (g.matches.length > 0) return "muted";
  return "loss";
}

/** Compact grade: "★ 3 good · 127" with the tier spread on hover. */
export function GradePill({ grade }: { grade: GradeResult | undefined }) {
  if (!grade) return <Pill tone="muted">ungraded</Pill>;
  const tiers = Object.entries(grade.tierCounts)
    .sort(([a], [b]) => Number(a) - Number(b))
    .map(([t, n]) => `T${t}×${n}`)
    .join(" ");
  return (
    <Pill
      tone={gradeTone(grade)}
      title={`${grade.goodCount} desired mods at T1/T2${grade.keyPresent ? ", key modifier present" : ""} · score ${grade.score}${tiers ? ` · ${tiers}` : ""}`}
    >
      {grade.keyPresent && <span title="Key modifier landed">★</span>}
      {grade.goodCount} good
      <span className="dim" style={{ fontWeight: 400 }}>
        · {grade.score}
      </span>
    </Pill>
  );
}

/** "T2.3" — the tier, nudged by how low the roll sat in its range. */
function landedText(m: GradeMatch): string {
  if (m.tier === undefined) return "?";
  if (m.effectiveTier === undefined || m.effectiveTier === m.tier) return `T${m.tier}`;
  return `T${m.effectiveTier.toFixed(1)}`;
}

/**
 * Why an item scored what it did: the per-mod arithmetic for what landed,
 * then the key multiplier (recovered from the grade itself, so it matches
 * what was applied). Misses are a count until asked for.
 */
export function GradeExplain({ grade }: { grade: GradeResult }) {
  const [showMissed, setShowMissed] = useState(false);
  const subtotal = grade.matches.reduce((s, m) => s + m.credit, 0);
  const mult =
    grade.keyPresent && subtotal > 0 ? Math.round((grade.score / subtotal) * 100) / 100 : 1;
  return (
    <table className="table table--compact explain">
      <thead>
        <tr>
          <th>Wanted</th>
          <th>Affix</th>
          <th title="Tier it landed at, nudged toward the next tier by a low roll">Landed</th>
          <th title="Where the roll sits in its tier's range">Roll</th>
          <th className="r" title="Build usage share">
            Build %
          </th>
          <th className="r" title="Tier factor at the landed (roll-adjusted) tier">
            × tier
          </th>
          <th className="r" title="Build % × tier factor, as points">
            Credit
          </th>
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
              <span className="row" style={{ gap: 3 }}>
                <Pill tone={m.landedAffix ?? m.affix} size="xs">
                  {(m.landedAffix ?? m.affix)[0]?.toUpperCase()}
                </Pill>
                {m.landedAffix && m.landedAffix !== m.affix && (
                  <span
                    className="warn"
                    style={{ fontSize: 10.5 }}
                    title={`Landed as a ${m.landedAffix}; the wish list says ${m.affix}`}
                  >
                    (wanted {m.affix[0]?.toUpperCase()})
                  </span>
                )}
              </span>
            </td>
            <td className={m.tier !== undefined && m.tier <= 2 ? "gain num" : "num"}>
              {landedText(m)}
            </td>
            <td>
              <RollBar roll={m.roll} />
            </td>
            <td className="r num">{Math.round(m.desirability * 100)}%</td>
            <td className="r num">{m.tierFactor}</td>
            <td className="r gain num">{m.credit}</td>
          </tr>
        ))}
        {grade.missed.length > 0 && (
          <tr className="explain__missed">
            <td colSpan={7}>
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
              <td>
                <Pill tone={m.affix} size="xs">
                  {m.affix[0]?.toUpperCase()}
                </Pill>
              </td>
              <td>missed</td>
              <td />
              <td />
              <td />
              <td className="r">0</td>
            </tr>
          ))}
        {grade.keyPresent && (
          <tr>
            <td colSpan={6} className="label">
              Key modifier landed
            </td>
            <td className="r num">× {mult}</td>
          </tr>
        )}
        <tr>
          <td colSpan={6} className="label">
            Score{" "}
            {grade.extraCount > 0 && (
              <span className="dim">
                · {grade.extraCount} other mod{grade.extraCount === 1 ? "" : "s"} on the item
              </span>
            )}
          </td>
          <td className="r num">
            <b>{grade.score}</b>
            {grade.keyPresent && subtotal > 0 && (
              <span className="dim" title="Before the key multiplier">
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

/** Tiny bar: how far up its range the roll sits. */
function RollBar({ roll }: { roll: number | undefined }) {
  if (roll === undefined) return <span className="dim">—</span>;
  const pct = Math.round(roll * 100);
  return (
    <span
      className="row"
      style={{ gap: 5 }}
      title={`${pct}% of the way from the tier's minimum to its maximum roll`}
    >
      <span className="bar" style={{ width: 40 }}>
        <span className="bar__fill" style={{ width: `${pct}%`, display: "block" }} />
      </span>
      <span className="dim num" style={{ fontSize: 11 }}>
        {pct}%
      </span>
    </span>
  );
}
