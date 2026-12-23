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
  return new Map(
    [...sums].map(([ref, { above, below, expected }]) => [
      ref,
      // One added to each: two dear items out of four prove little, and shouldn't top the list.
      { above, below, times: (above + 1) / (expected + 1) },
    ]),
  );
}
