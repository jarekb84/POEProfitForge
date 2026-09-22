/**
 * The numbers grading runs on, and the arithmetic that reads them: tier
 * factors, the class ladder, the synergy and relevant-count multipliers.
 * Global (Settings → Grading, `weights.repo.ts`), never per craft; part of
 * the rules fingerprint so a change makes every grade stale. `grade.ts`
 * does the matching and the sum.
 */
import type { EffectiveClass, ModifierClass } from "@/domain/entities";

export interface GradingWeights {
  /** Points a landed modifier starts from, before build % and tier. Trash is 0. */
  classPoints: Record<ModifierClass, number>;
  /** T1 → 1 (full credit); tiers past the table get `tierFactorFloor`. */
  tierFactors: Record<number, number>;
  tierFactorFloor: number;
  /** No tier data (paste without Advanced Mod Descriptions). */
  tierFactorUnknown: number;
  /** A class keeps its band at or above this tier (2 → T1–T2, bottom-roll T2 included). */
  fullBandTier: number;
  /** One step down the ladder at or above this tier (4 → T3–T4). */
  midBandTier: number;
  /**
   * Two steps at or above this tier (6 → T5–T6), three — all the way to
   * filler — past it. Reached mostly by an implicit placed on a long ladder:
   * a ring's +21 maximum Mana is the T11 of 12 prefix band.
   */
  lowBandTier: number;
  /** Multiplier on every effective-premium credit, by how many premiums landed (1, 2, 3+). */
  premiumSynergy: Record<number, number>;
  /** Multiplier on the whole score, by landed non-trash count (≤3, 4, 5, 6+). */
  relevantMultiplier: Record<number, number>;
}

export const DEFAULT_WEIGHTS: GradingWeights = {
  classPoints: { premium: 120, good: 30, filler: 10, trash: 0 },
  tierFactors: { 1: 1, 2: 0.85, 3: 0.55, 4: 0.35 },
  tierFactorFloor: 0.2,
  tierFactorUnknown: 0.7,
  fullBandTier: 2,
  midBandTier: 4,
  lowBandTier: 6,
  premiumSynergy: { 1: 1, 2: 1.5, 3: 2 },
  relevantMultiplier: { 3: 0.8, 4: 1, 5: 1.25, 6: 1.5 },
};

/** How far a worst-possible roll pushes a tier toward the next one (0.5 → "T2.5"). */
export const ROLL_SPAN = 0.5;
/** An implicit's range is read as spanning this many tiers below T1: min roll → T3. */
export const IMPLICIT_TIER_SPAN = 2;

/** Where an implicit lands when nothing could place it against the ladder. */
export const IMPLICIT_CLASS = "filler" as const;
/** The best an implicit may be called: premium is a claim about an affix. */
export const IMPLICIT_CLASS_CAP = "good" as const;

/** Ladder a class walks down as the tier gets worse. Filler and trash stay put. */
const LADDER: readonly EffectiveClass[] = ["premium", "good", "okay", "filler"];

/** Factor at an integer tier. */
export function tierFactor(tier: number | undefined, w: GradingWeights = DEFAULT_WEIGHTS): number {
  if (tier === undefined) return w.tierFactorUnknown;
  return w.tierFactors[tier] ?? w.tierFactorFloor;
}

/** Factor at a fractional (roll-adjusted) tier, interpolated between integer tiers. */
export function tierFactorAt(
  effectiveTier: number | undefined,
  w: GradingWeights = DEFAULT_WEIGHTS,
): number {
  if (effectiveTier === undefined) return w.tierFactorUnknown;
  const lo = Math.floor(effectiveTier);
  const f = effectiveTier - lo;
  if (f === 0) return tierFactor(lo, w);
  return tierFactor(lo, w) + (tierFactor(lo + 1, w) - tierFactor(lo, w)) * f;
}

/**
 * Steps down the ladder: 0 at T1–T2, 1 at T3–T4 or without tier data, 2 at
 * T5–T6, 3 (filler, whatever it was filed as) past that. A bottom-roll T2
 * ("T2.5") stays in its band.
 */
export function bandSteps(
  effectiveTier: number | undefined,
  w: GradingWeights = DEFAULT_WEIGHTS,
): number {
  if (effectiveTier === undefined) return 1;
  if (effectiveTier <= w.fullBandTier + ROLL_SPAN) return 0;
  if (effectiveTier <= w.midBandTier + ROLL_SPAN) return 1;
  if (effectiveTier <= w.lowBandTier + ROLL_SPAN) return 2;
  return 3;
}

/** The configured class walked down the ladder by the tier band it landed in. */
export function effectiveClassOf(
  cls: ModifierClass,
  effectiveTier: number | undefined,
  w: GradingWeights = DEFAULT_WEIGHTS,
): EffectiveClass {
  if (cls === "trash" || cls === "filler") return cls;
  const i = LADDER.indexOf(cls) + bandSteps(effectiveTier, w);
  return LADDER[Math.min(i, LADDER.length - 1)] ?? "filler";
}

/**
 * An implicit's effective class. The game prints no tier on one, only a
 * range — but the same stat usually exists as an affix on the base with a
 * full ladder, and `modPool` reads the roll against it: a Topaz Ring's
 * +30% Lightning Resistance is the T4 suffix band, while its +21 maximum
 * Mana is the T11 prefix band, though both are top-ish rolls of their own
 * range. *Placed* that way it walks the ladder like an affix, but never
 * reaches premium. Unplaced — no pool data, or an implicit with no affix
 * counterpart — nothing says what it is worth, so it is filler.
 */
export function implicitClassOf(
  cls: ModifierClass,
  effectiveTier: number | undefined,
  placed: boolean,
  w: GradingWeights = DEFAULT_WEIGHTS,
): EffectiveClass {
  if (!placed) return IMPLICIT_CLASS;
  const c = effectiveClassOf(cls, effectiveTier, w);
  return c === "premium" ? IMPLICIT_CLASS_CAP : c;
}

/** classPoints + build %, what the tier factor scales. Trash is worth nothing at any tier. */
export function basePointsOf(
  cls: ModifierClass,
  buildPct: number | undefined,
  w: GradingWeights = DEFAULT_WEIGHTS,
): number {
  if (cls === "trash") return 0;
  return w.classPoints[cls] + (buildPct ?? 0);
}

/** Lookup in a ladder keyed by count, clamped to its ends: {1, 2, 3} answers 5 with the 3 entry. */
function ladderAt(table: Record<number, number>, n: number): number {
  const keys = Object.keys(table)
    .map(Number)
    .sort((a, b) => a - b);
  const lo = keys[0];
  const hi = keys[keys.length - 1];
  if (lo === undefined || hi === undefined) return 1;
  return table[Math.max(lo, Math.min(hi, n))] ?? 1;
}

export function premiumSynergyAt(n: number, w: GradingWeights = DEFAULT_WEIGHTS): number {
  return n === 0 ? 1 : ladderAt(w.premiumSynergy, n);
}

export function relevantMultiplierAt(n: number, w: GradingWeights = DEFAULT_WEIGHTS): number {
  return ladderAt(w.relevantMultiplier, n);
}

/** Stored weights may predate a field; every read goes through this. */
export function withDefaults(partial: Partial<GradingWeights> | undefined): GradingWeights {
  if (!partial) return DEFAULT_WEIGHTS;
  return {
    ...DEFAULT_WEIGHTS,
    ...partial,
    classPoints: { ...DEFAULT_WEIGHTS.classPoints, ...partial.classPoints },
    tierFactors: { ...DEFAULT_WEIGHTS.tierFactors, ...partial.tierFactors },
    premiumSynergy: { ...DEFAULT_WEIGHTS.premiumSynergy, ...partial.premiumSynergy },
    relevantMultiplier: { ...DEFAULT_WEIGHTS.relevantMultiplier, ...partial.relevantMultiplier },
  };
}
