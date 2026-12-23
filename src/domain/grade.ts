/**
 * The persisted shape of a grade: what an item's result scored against its
 * wish list, and why. Stored on items (and each earlier capture), so changes
 * here go with a migration in `src/db/schema.ts`.
 */
import type { Id, Timestamp } from "./common";
import type { AffixKind, EffectiveClass, ModifierClass, ModifierSlot } from "./craft";

export interface GradeMatch {
  desiredId: Id;
  template: string;
  /** Affix the wish list files it under — a categorization, not a requirement. */
  affix: AffixKind;
  /** Where the stat actually landed: prefix, suffix or the implicit. */
  landedAffix?: ModifierSlot;
  /** The game's tier. Implicits have none. */
  tier?: number;
  /**
   * Where the roll sits inside its range, 0 (worst) to 1 (best), when
   * Advanced Mod Descriptions gave the range. Hybrids average their lines.
   */
  roll?: number;
  /**
   * Tier adjusted by roll: a bottom-of-range T2 is a "T2.5". Equals `tier`
   * when the roll is unknown. An implicit's roll is read across T1–T3 unless
   * `impliedTier` placed it on the base's real ladder.
   */
  effectiveTier?: number;
  /**
   * For an implicit: where its roll sits on the base's *affix* ladder, since
   * the game prints no tier on one. "+30% to Lightning Resistance" on a
   * Topaz Ring is the T4 of 8 suffix band.
   */
  impliedTier?: { tier: number; of: number; text: string };
  /** As configured on the wish list. */
  class: ModifierClass;
  /** What it is at the tier it landed: the class walked down the ladder by tier band. */
  effectiveClass: EffectiveClass;
  buildPct?: number;
  /** classPoints[class] + buildPct — what the tier factor scales. */
  basePoints: number;
  /** Multiplier for the effective tier (T1 = 1). */
  tierFactor: number;
  /** Points before synergy: round(basePoints × tierFactor). */
  credit: number;
  /**
   * Index into `result.modifiers`, or into `result.implicits` when
   * `landedAffix` is "implicit". One wish can produce several matches — the
   * same stat landing twice — each with its own index.
   */
  modifierIndex: number;
}

/** Landed modifiers by effective class; trash counts flagged-trash and unlisted mods alike. */
export type ClassCounts = Record<EffectiveClass, number>;

/**
 * Grades written before modifier classes (schema < 4) lack `counts`; they
 * read as stale and show as such until re-graded.
 */
export interface GradeResult {
  /**
   * round((Σ non-premium credit + Σ premium credit × premiumSynergy) × relevantMultiplier).
   * Integer points.
   */
  score: number;
  /** The displayed grade: "P2 G1 O1 F1" — counts by effective class, zeros omitted. */
  label: string;
  counts: ClassCounts;
  /**
   * Landed desired modifiers whose effective class is not trash, counting
   * prefix/suffix landings only: the implicit and a corruption enhancement
   * are not affixes and never pad the count.
   */
  relevantCount: number;
  /** Applied to every effective-premium credit, by how many landed. */
  premiumSynergy: number;
  /** Applied to the whole sum, by relevantCount. */
  relevantMultiplier: number;
  matches: GradeMatch[];
  /** Desired modifiers that did not land. */
  missed: Array<{ desiredId: Id; template: string; affix: AffixKind }>;
  /** Tier → how many matched desirable mods landed there ("?" unknown, "implicit" for implicits). */
  tierCounts: Record<string, number>;
  /** Mods on the item that are not in the desired list. */
  extraCount: number;
  suggestedTierId?: Id;
  /** Fingerprint of the rules used, so re-grading can be offered when they change. */
  rulesVersion: string;
  gradedAt: Timestamp;
}
