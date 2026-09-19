/**
 * Rule-driven modifier grading. Pure: the same rules and the same item always
 * produce the same grade, and every point is traceable to a matched modifier.
 *
 * Scheme (v4 — nothing is weighted by hand; integer points):
 *  - Each desired modifier's *desirability* is its build usage share
 *    (`buildPct / 100`, `DEFAULT_DESIRABILITY` when unknown).
 *  - Landing it earns `round(desirability × tierFactor × 100)` points. The
 *    tier factor is steep near the top (T1 1, T2 0.85, T3 0.55 …) and the
 *    *roll within the tier* nudges it: a bottom-of-range T2 is treated as a
 *    "T2.5", halfway to T3 — a real but not gigantic effect.
 *  - A desired stat is matched wherever it landed — prefix, suffix or the
 *    implicit. The wish list's affix only files the wish (a stat like item
 *    rarity rolls as either, and a base's implicit can carry it too);
 *    `landedAffix` records where it actually sits. An implicit has no tier,
 *    so its roll is read across T1–T3: a max roll counts as T1, the minimum
 *    as T3.
 *  - `score` is the sum, × `keyMultiplier` when a modifier flagged `key`
 *    landed.
 *  - The displayed grade is derived: `goodCount` (desired mods at T1/T2) plus
 *    the key flag, e.g. "3 good ★". Outcome tiers use the numeric score.
 *
 * Rules are fingerprinted (`rulesVersion`) so old grades stay as they were
 * when the rules change; re-grading is an explicit action.
 */
import type {
  Craft,
  DesiredModifier,
  GradeMatch,
  GradeResult,
  OutcomeTier,
} from "@/domain/entities";
import type { ParsedItem, ParsedModifier } from "@/domain/item-text/types";
import { knowledge, templateKey } from "@/knowledge";

export type StatResolver = (template: string) => string | undefined;

/** Default resolver: the knowledge seam, when its data has loaded. */
export const defaultResolver: StatResolver = (template) =>
  knowledge.isLoaded ? knowledge.statByTemplateText(template)?.ref : undefined;

export interface GradeRules {
  desiredMods: DesiredModifier[];
  keyMultiplier?: number;
  outcomeTiers?: OutcomeTier[];
}

export const DEFAULT_KEY_MULTIPLIER = 3;
/** Desirability for a modifier whose build usage is unknown. */
export const DEFAULT_DESIRABILITY = 0.5;
/** Landing at T1 is full credit; T5 and worse count for a fifth. */
export const TIER_FACTORS: Record<number, number> = { 1: 1, 2: 0.85, 3: 0.55, 4: 0.35 };
export const TIER_FACTOR_FLOOR = 0.2;
/** No tier data (paste without Advanced Mod Descriptions): between T2 and T3. */
export const TIER_FACTOR_UNKNOWN = 0.7;
/** A landed desired modifier counts as "good" at this tier or better. */
export const GOOD_TIER = 2;
/** How far a worst-possible roll pushes a tier toward the next one (0.5 → "T2.5"). */
export const ROLL_SPAN = 0.5;
/** An implicit's range is read as spanning this many tiers below T1: min roll → T3. */
export const IMPLICIT_TIER_SPAN = 2;

/** Factor at an integer tier. */
export function tierFactor(tier: number | undefined): number {
  if (tier === undefined) return TIER_FACTOR_UNKNOWN;
  return TIER_FACTORS[tier] ?? TIER_FACTOR_FLOOR;
}

/** Factor at a fractional (roll-adjusted) tier, interpolated between integer tiers. */
export function tierFactorAt(effectiveTier: number | undefined): number {
  if (effectiveTier === undefined) return TIER_FACTOR_UNKNOWN;
  const lo = Math.floor(effectiveTier);
  const f = effectiveTier - lo;
  if (f === 0) return tierFactor(lo);
  return tierFactor(lo) + (tierFactor(lo + 1) - tierFactor(lo)) * f;
}

/**
 * Where a modifier rolled inside its tier: 0 at the range minimum, 1 at the
 * maximum, averaged over every value that has a range. Undefined without
 * Advanced Mod Descriptions or for fixed-value mods ("+1 to Level of …").
 */
export function rollPosition(mod: ParsedModifier): number | undefined {
  const ps: number[] = [];
  for (const line of mod.lines) {
    if (line.ranges.length === 0 || line.ranges.length !== line.values.length) continue;
    for (let i = 0; i < line.values.length; i++) {
      const r = line.ranges[i];
      const v = line.values[i];
      if (!r || v === undefined || r.max <= r.min) continue;
      ps.push(Math.min(1, Math.max(0, (v - r.min) / (r.max - r.min))));
    }
  }
  if (ps.length === 0) return undefined;
  return ps.reduce((a, b) => a + b, 0) / ps.length;
}

/** "T2.3": the tier plus how far down its range the roll sits. */
export function effectiveTierOf(
  tier: number | undefined,
  roll: number | undefined,
): number | undefined {
  if (tier === undefined) return undefined;
  if (roll === undefined) return tier;
  return Math.round((tier + (1 - roll) * ROLL_SPAN) * 100) / 100;
}

/** An implicit has no tier: its roll alone places it, T1 at max down to T3 at min. */
export function implicitEffectiveTier(roll: number | undefined): number | undefined {
  if (roll === undefined) return undefined;
  return Math.round((1 + (1 - roll) * IMPLICIT_TIER_SPAN) * 100) / 100;
}

/** A landed desired modifier is "good" at T1/T2 — a bottom-roll T2 ("T2.5") still counts. */
export function isGoodTier(effectiveTier: number | undefined): boolean {
  return effectiveTier !== undefined && effectiveTier <= GOOD_TIER + ROLL_SPAN;
}

export function desirability(mod: Pick<DesiredModifier, "buildPct">): number {
  return mod.buildPct === undefined ? DEFAULT_DESIRABILITY : mod.buildPct / 100;
}

export function keyMultiplierOf(rules: Pick<GradeRules, "keyMultiplier">): number {
  return rules.keyMultiplier ?? DEFAULT_KEY_MULTIPLIER;
}

export function gradeLabel(goodCount: number, keyPresent: boolean): string {
  return `${goodCount} good${keyPresent ? " ★" : ""}`;
}

export function rulesVersion(rules: GradeRules): string {
  const canon = JSON.stringify({
    v: 4,
    mods: rules.desiredMods.map((m) => [
      m.template,
      m.statRef ?? "",
      m.affix,
      m.buildPct ?? null,
      m.key ?? false,
    ]),
    keyMultiplier: keyMultiplierOf(rules),
  });
  // djb2 — short, stable, good enough to detect "rules changed".
  let h = 5381;
  for (let i = 0; i < canon.length; i++) h = ((h << 5) + h + canon.charCodeAt(i)) | 0;
  return (h >>> 0).toString(16);
}

const SKIP_KINDS = new Set<ParsedModifier["kind"]>(["rune", "enchant"]);

/** One place a desired stat could have landed, with what it would be worth there. */
interface Candidate {
  slot: "explicit" | "implicit";
  /** Index into `item.modifiers` or, for the implicit slot, `item.implicits`. */
  index: number;
  mod: ParsedModifier;
  roll: number | undefined;
  effectiveTier: number | undefined;
  tierFactor: number;
}

function candidatesOf(item: ParsedItem): Candidate[] {
  const out: Candidate[] = [];
  item.modifiers.forEach((mod, index) => {
    if (SKIP_KINDS.has(mod.kind) || mod.kind === "implicit") return;
    const roll = rollPosition(mod);
    const effectiveTier = effectiveTierOf(mod.tier, roll);
    out.push({
      slot: "explicit",
      index,
      mod,
      roll,
      effectiveTier,
      tierFactor: tierFactorAt(effectiveTier),
    });
  });
  item.implicits.forEach((mod, index) => {
    const roll = rollPosition(mod);
    const effectiveTier = implicitEffectiveTier(roll);
    out.push({
      slot: "implicit",
      index,
      mod,
      roll,
      effectiveTier,
      tierFactor: tierFactorAt(effectiveTier),
    });
  });
  return out;
}

export function gradeWithRules(
  rules: GradeRules,
  item: ParsedItem,
  resolve: StatResolver = defaultResolver,
  now: () => string = () => new Date().toISOString(),
): GradeResult {
  const candidates = candidatesOf(item);
  const used = new Set<Candidate>();
  const matches: GradeMatch[] = [];
  const missed: GradeResult["missed"] = [];

  for (const desired of rules.desiredMods) {
    const desiredRef = desired.statRef ?? resolve(desired.template);
    // Every unused slot carrying the stat is a hit; the best-tiered one is
    // credited. Where the wish list filed the stat never hides a hit.
    let found: Candidate | undefined;
    for (const c of candidates) {
      if (used.has(c)) continue;
      const hit = c.mod.lines.some((l) => {
        if (templateKey(l.template) === templateKey(desired.template)) return true;
        const ref = resolve(l.template);
        return ref !== undefined && ref === desiredRef;
      });
      if (!hit) continue;
      if (!found || c.tierFactor > found.tierFactor) found = c;
    }
    if (!found) {
      missed.push({ desiredId: desired.id, template: desired.template, affix: desired.affix });
      continue;
    }
    used.add(found);
    const d = desirability(desired);
    const tf = found.tierFactor;
    const mod = found.mod;
    const match: GradeMatch = {
      desiredId: desired.id,
      template: desired.template,
      affix: desired.affix,
      landedAffix: found.slot === "implicit" ? "implicit" : mod.affix,
      roll: found.roll,
      effectiveTier: found.effectiveTier,
      desirability: d,
      tierFactor: Math.round(tf * 100) / 100,
      credit: Math.round(d * tf * 100),
      key: desired.key === true,
      modifierIndex: found.index,
    };
    if (mod.tier !== undefined) match.tier = mod.tier;
    matches.push(match);
  }

  const mult = keyMultiplierOf(rules);
  const keyPresent = matches.some((m) => m.key);
  const base = matches.reduce((s, m) => s + m.credit, 0);
  const score = Math.round(base * (keyPresent ? mult : 1));
  const anyKeyDefined = rules.desiredMods.some((m) => m.key);
  const maxScore = Math.round(
    rules.desiredMods.reduce((s, m) => s + desirability(m) * 100, 0) * (anyKeyDefined ? mult : 1),
  );
  const goodCount = matches.filter((m) => isGoodTier(m.effectiveTier)).length;

  const tierCounts: Record<string, number> = {};
  for (const m of matches) {
    const k =
      m.landedAffix === "implicit" ? "implicit" : m.tier === undefined ? "?" : String(m.tier);
    tierCounts[k] = (tierCounts[k] ?? 0) + 1;
  }
  const usedExplicit = new Set([...used].filter((c) => c.slot !== "implicit").map((c) => c.index));
  const extraCount = item.modifiers.filter(
    (m, i) => !usedExplicit.has(i) && m.kind !== "rune" && m.kind !== "enchant",
  ).length;

  const suggestedTierId = (rules.outcomeTiers ?? [])
    .filter((t) => t.minScore !== undefined && score >= t.minScore)
    .sort((a, b) => (b.minScore ?? 0) - (a.minScore ?? 0))[0]?.id;

  return {
    score,
    maxScore,
    label: gradeLabel(goodCount, keyPresent),
    goodCount,
    keyPresent,
    matches,
    missed,
    tierCounts,
    extraCount,
    suggestedTierId,
    rulesVersion: rulesVersion(rules),
    gradedAt: now(),
  };
}

/** Grades against a craft's current rules. Undefined when the craft has no rules yet. */
export function gradeItem(
  craft: Craft,
  item: ParsedItem,
  resolve?: StatResolver,
): GradeResult | undefined {
  if (craft.desiredMods.length === 0) return undefined;
  return gradeWithRules(craft, item, resolve);
}

export function gradeIsStale(craft: Craft, grade: GradeResult | undefined): boolean {
  if (!grade) return craft.desiredMods.length > 0;
  return grade.rulesVersion !== rulesVersion(craft);
}
