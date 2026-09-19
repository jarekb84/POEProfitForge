/**
 * Rule-driven modifier grading. Pure: the same rules and the same item always
 * produce the same grade, and every point is traceable to a matched modifier.
 *
 * Scheme (v3 — nothing is weighted by hand; integer points):
 *  - Each desired modifier's *desirability* is its build usage share
 *    (`buildPct / 100`, `DEFAULT_DESIRABILITY` when unknown).
 *  - Landing it earns `round(desirability × tierFactor × 100)` points. The
 *    tier factor is steep near the top (T1 1, T2 0.85, T3 0.55 …) and the
 *    *roll within the tier* nudges it: a bottom-of-range T2 is treated as a
 *    "T2.5", halfway to T3 — a real but not gigantic effect.
 *  - A desired stat is matched wherever it landed; the wish list's affix is a
 *    guess and a wrong guess must not hide a hit (`landedAffix` records the
 *    truth).
 *  - `score` is the sum, × `keyMultiplier` when a modifier flagged `key`
 *    landed.
 *  - The displayed grade is derived: `goodCount` (desired mods at T1/T2) plus
 *    the key flag, e.g. "3 good ★". Outcome tiers use the numeric score.
 *
 * Rules are fingerprinted (`rulesVersion`) so old grades stay as they were
 * when the rules change; re-grading is an explicit action.
 */
import type {
  AffixKind,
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
    v: 3,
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

const SKIP_KINDS = new Set<ParsedModifier["kind"]>(["implicit", "rune", "enchant"]);

export function gradeWithRules(
  rules: GradeRules,
  item: ParsedItem,
  resolve: StatResolver = defaultResolver,
  now: () => string = () => new Date().toISOString(),
): GradeResult {
  const used = new Set<number>();
  const matches: GradeMatch[] = [];
  const missed: GradeResult["missed"] = [];

  for (const desired of rules.desiredMods) {
    const desiredRef = desired.statRef ?? resolve(desired.template);
    // Every unused modifier carrying the stat; the one with the wished-for
    // affix wins, otherwise the first. A guessed affix never hides a hit.
    let found = -1;
    for (let i = 0; i < item.modifiers.length; i++) {
      if (used.has(i)) continue;
      const mod = item.modifiers[i];
      if (!mod || SKIP_KINDS.has(mod.kind)) continue;
      const hit = mod.lines.some((l) => {
        if (templateKey(l.template) === templateKey(desired.template)) return true;
        const ref = resolve(l.template);
        return ref !== undefined && ref === desiredRef;
      });
      if (!hit) continue;
      if (found < 0) found = i;
      if (mod.affix === desired.affix) {
        found = i;
        break;
      }
    }
    if (found < 0) {
      missed.push({ desiredId: desired.id, template: desired.template, affix: desired.affix });
      continue;
    }
    used.add(found);
    const mod = item.modifiers[found] as ParsedModifier;
    const roll = rollPosition(mod);
    const effectiveTier = effectiveTierOf(mod.tier, roll);
    const d = desirability(desired);
    const tf = tierFactorAt(effectiveTier);
    matches.push({
      desiredId: desired.id,
      template: desired.template,
      affix: desired.affix,
      landedAffix: mod.affix as AffixKind | undefined,
      tier: mod.tier,
      roll,
      effectiveTier,
      desirability: d,
      tierFactor: Math.round(tf * 100) / 100,
      credit: Math.round(d * tf * 100),
      key: desired.key === true,
      modifierIndex: found,
    });
  }

  const mult = keyMultiplierOf(rules);
  const keyPresent = matches.some((m) => m.key);
  const base = matches.reduce((s, m) => s + m.credit, 0);
  const score = Math.round(base * (keyPresent ? mult : 1));
  const anyKeyDefined = rules.desiredMods.some((m) => m.key);
  const maxScore = Math.round(
    rules.desiredMods.reduce((s, m) => s + desirability(m) * 100, 0) * (anyKeyDefined ? mult : 1),
  );
  const goodCount = matches.filter((m) => m.tier !== undefined && m.tier <= GOOD_TIER).length;

  const tierCounts: Record<string, number> = {};
  for (const m of matches) {
    const k = m.tier === undefined ? "?" : String(m.tier);
    tierCounts[k] = (tierCounts[k] ?? 0) + 1;
  }
  const extraCount = item.modifiers.filter(
    (m, i) => !used.has(i) && m.kind !== "rune" && m.kind !== "enchant",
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
