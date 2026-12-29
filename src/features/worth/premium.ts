/**
 * How much likelier a modifier is on dear items than the usual one, from
 * meetthemarket.gg counts. A long bar there means "common", not "premium":
 * what tells is how many dear items have it against how many you'd expect
 * from how common it is. The site counts no further than "10k+", so for the
 * commonest that is only the most it can be. Pure;
 * public/scripts/meetthemarket.user.js works out the same number on the page.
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
  /** Its ordinary items were too many to count: `times` is the most it can be. */
  atMost?: true;
}

type Count = PremiumReading["mods"][number];

/** Where the site stops counting. */
const CAP = 10_000;
/** The line is the 90th percentile: nine ordinary items to each dear one. */
const ORDINARY = 9;
/** More dear items than this with (next to) no ordinary ones is a label misread, not a jackpot. */
const MISREAD = 100;

/** The script kept "10k+" as 10 until 1.23, and a missing label as none. */
function counted(m: Count): Count | undefined {
  if (m.orMore || m.above <= MISREAD) return m;
  if (m.below === 0) return undefined;
  return m.below === 10 ? { ...m, below: CAP, orMore: true } : m;
}

/** By modifier, over every page read. */
export function premiumOf(readings: readonly PremiumReading[]): Map<string, Premium> {
  const sums = new Map<string, Omit<Premium, "times">>();
  for (const reading of readings) {
    const mods = reading.mods.flatMap((m) => counted(m) ?? []);
    const above = mods.reduce((n, m) => n + m.above, 0);
    const below = mods.reduce((n, m) => n + m.below, 0);
    if (above === 0 || below === 0) continue;
    // With the commonest cut off, the sum of what is left says nothing.
    const dearShare = mods.some((m) => m.orMore) ? 1 / ORDINARY : above / below;
    for (const m of mods) {
      const ref = knowledge.statByTemplateText(m.text)?.ref ?? m.text;
      const sum = sums.get(ref) ?? { above: 0, below: 0, expected: 0 };
      sum.above += m.above;
      sum.below += m.below;
      sum.expected += m.below * dearShare;
      if (m.orMore) sum.atMost = true;
      sums.set(ref, sum);
    }
  }
  return new Map([...sums].map(([ref, counts]) => [ref, withTimes(counts)]));
}

/** Several modifiers read as one: the three elements, for a total of them. */
export function premiumTogether(of: readonly Premium[]): Premium | undefined {
  if (of.length === 0) return undefined;
  const total = (key: "above" | "below" | "expected") => of.reduce((n, p) => n + p[key], 0);
  return withTimes({
    above: total("above"),
    below: total("below"),
    expected: total("expected"),
    ...(of.some((p) => p.atMost) && { atMost: true }),
  });
}

// One added to each: two dear items out of four prove little, and shouldn't top the list.
const withTimes = (p: Omit<Premium, "times">): Premium => ({
  ...p,
  times: (p.above + 1) / (p.expected + 1),
});
