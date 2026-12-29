/**
 * How much likelier a modifier is on dear items than the usual one, from
 * meetthemarket.gg counts. A long bar there means "common", not "premium":
 * what tells is how many dear items have it against how many you'd expect
 * from how common it is. Pure; public/scripts/meetthemarket.user.js works
 * out the same number on the page.
 */
import type { PremiumReading } from "@/domain/worth";
import { knowledge } from "@/knowledge";

export interface Premium {
  /** 36: thirty-six times as often on dear items as its commonness explains. */
  times: number;
  above: number;
  below: number;
  /** How many dear items its commonness alone would give. */
  expected: number;
}

/** By modifier, over every page read. */
export function premiumOf(readings: readonly PremiumReading[]): Map<string, Premium> {
  const sums = new Map<string, { above: number; below: number; expected: number }>();
  for (const { mods } of readings) {
    const above = mods.reduce((n, m) => n + m.above, 0);
    const below = mods.reduce((n, m) => n + m.below, 0);
    if (above === 0 || below === 0) continue;
    for (const m of mods) {
      const ref = knowledge.statByTemplateText(m.text)?.ref ?? m.text;
      const sum = sums.get(ref) ?? { above: 0, below: 0, expected: 0 };
      sum.above += m.above;
      sum.below += m.below;
      sum.expected += (m.below * above) / below;
      sums.set(ref, sum);
    }
  }
  return new Map([...sums].map(([ref, counts]) => [ref, withTimes(counts)]));
}

/** Several modifiers read as one: the three elements, for a total of them. */
export function premiumTogether(of: readonly Premium[]): Premium | undefined {
  if (of.length === 0) return undefined;
  const total = (key: "above" | "below" | "expected") => of.reduce((n, p) => n + p[key], 0);
  return withTimes({ above: total("above"), below: total("below"), expected: total("expected") });
}

// One added to each: two dear items out of four prove little, and shouldn't top the list.
const withTimes = (p: Omit<Premium, "times">): Premium => ({
  ...p,
  times: (p.above + 1) / (p.expected + 1),
});
