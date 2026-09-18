/**
 * Rule-driven modifier grading. Pure: the same rules and the same item always
 * produce the same grade, and every point is traceable to a matched modifier.
 *
 * Scheme:
 *  - Each desired modifier is worth `weight` points (1 = full, 0.5 = partial).
 *  - Landing it at or better than `minTier` earns the full weight; one tier
 *    worse earns half; anything worse earns a quarter. No `minTier` → any tier
 *    earns full credit.
 *  - `score` is the sum. Thresholds are cumulative bars on `score`; the grade
 *    is the highest one cleared.
 *  - `tierCounts` shows how many desirable mods landed at each tier — the
 *    "premium or merely sellable" signal.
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
  thresholds: Craft["thresholds"];
  outcomeTiers?: OutcomeTier[];
}

export function tierFactor(tier: number | undefined, minTier: number | undefined): number {
  if (minTier === undefined || tier === undefined) return 1;
  if (tier <= minTier) return 1;
  if (tier === minTier + 1) return 0.5;
  return 0.25;
}

export function rulesVersion(rules: GradeRules): string {
  const canon = JSON.stringify({
    mods: rules.desiredMods.map((m) => [
      m.template,
      m.statRef ?? "",
      m.affix,
      m.weight,
      m.minTier ?? null,
    ]),
    thresholds: rules.thresholds.map((t) => [t.name, t.minScore]),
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
    const credit = desired.weight * tierFactor(mod?.tier, desired.minTier);
    matches.push({
      desiredId: desired.id,
      template: desired.template,
      affix: desired.affix,
      tier: mod?.tier,
      weight: desired.weight,
      credit,
      modifierIndex: found,
    });
  }

  const score = round(matches.reduce((s, m) => s + m.credit, 0));
  const maxScore = round(rules.desiredMods.reduce((s, m) => s + m.weight, 0));
  const tierCounts: Record<string, number> = {};
  for (const m of matches) {
    const k = m.tier === undefined ? "?" : String(m.tier);
    tierCounts[k] = (tierCounts[k] ?? 0) + 1;
  }
  const extraCount = item.modifiers.filter(
    (m, i) => !used.has(i) && m.kind !== "rune" && m.kind !== "enchant",
  ).length;

  const threshold = [...rules.thresholds]
    .filter((t) => score >= t.minScore)
    .sort((a, b) => b.minScore - a.minScore)[0]?.name;

  const suggestedTierId = (rules.outcomeTiers ?? [])
    .filter((t) => t.minScore !== undefined && score >= t.minScore)
    .sort((a, b) => (b.minScore ?? 0) - (a.minScore ?? 0))[0]?.id;

  return {
    score,
    maxScore,
    threshold,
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
