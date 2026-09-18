/**
 * Rule-driven modifier grading. Pure: the same rules and the same item always
 * produce the same grade, and every point is traceable to a matched modifier.
 *
 * Scheme (v2 — nothing is weighted by hand):
 *  - Each desired modifier's *desirability* is its build usage share
 *    (`buildPct / 100`, `DEFAULT_DESIRABILITY` when unknown).
 *  - Landing it earns `desirability × tierFactor(tier)`: T1 full, then a
 *    steep drop-off so low-tier relevant mods still count for a little.
 *  - `score` is the sum, multiplied by `keyMultiplier` when a modifier flagged
 *    `key` landed — a build-defining mod dominates everything else.
 *  - The displayed grade is derived, not configured: `goodCount` (desired mods
 *    at T1/T2) plus the key flag, e.g. "3 good ★". Outcome tiers still use
 *    the numeric score for suggestions.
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
import type { ParsedItem } from "@/domain/item-text/types";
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

export function tierFactor(tier: number | undefined): number {
  if (tier === undefined) return TIER_FACTOR_UNKNOWN;
  return TIER_FACTORS[tier] ?? TIER_FACTOR_FLOOR;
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
    v: 2,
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
    let found = -1;
    for (let i = 0; i < item.modifiers.length; i++) {
      if (used.has(i)) continue;
      const mod = item.modifiers[i];
      if (!mod || mod.kind === "implicit" || mod.kind === "rune" || mod.kind === "enchant")
        continue;
      if (mod.affix !== undefined && mod.affix !== desired.affix) continue;
      const hit = mod.lines.some((l) => {
        if (templateKey(l.template) === templateKey(desired.template)) return true;
        const ref = resolve(l.template);
        return ref !== undefined && ref === desiredRef;
      });
      if (hit) {
        found = i;
        break;
      }
    }
    if (found < 0) {
      missed.push({ desiredId: desired.id, template: desired.template, affix: desired.affix });
      continue;
    }
    used.add(found);
    const mod = item.modifiers[found];
    const d = desirability(desired);
    const tf = tierFactor(mod?.tier);
    matches.push({
      desiredId: desired.id,
      template: desired.template,
      affix: desired.affix,
      tier: mod?.tier,
      desirability: d,
      tierFactor: tf,
      credit: round(d * tf),
      key: desired.key === true,
      modifierIndex: found,
    });
  }

  const mult = keyMultiplierOf(rules);
  const keyPresent = matches.some((m) => m.key);
  const base = matches.reduce((s, m) => s + m.desirability * m.tierFactor, 0);
  const score = round(base * (keyPresent ? mult : 1));
  const anyKeyDefined = rules.desiredMods.some((m) => m.key);
  const maxScore = round(
    rules.desiredMods.reduce((s, m) => s + desirability(m), 0) * (anyKeyDefined ? mult : 1),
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

function round(n: number): number {
  return Math.round(n * 1000) / 1000;
}
