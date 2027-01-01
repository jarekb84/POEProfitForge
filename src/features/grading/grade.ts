/**
 * Rule-driven modifier grading. Pure: the same rules, weights and item
 * always produce the same grade, and every point is traceable to a matched
 * modifier.
 *
 * Scheme (v7 — classes; the numbers live in weights.ts):
 *  - Each desired modifier has a *class* (premium / good / filler / trash)
 *    and a build usage share. Landing it earns
 *    `round((classPoints[class] + buildPct) × tierFactor)`. The tier factor
 *    is steep near the top (T1 1, T2 0.85, T3 0.55 …) and the *roll within
 *    the tier* nudges it: a bottom-of-range T2 is treated as a "T2.5".
 *  - The tier also decides what the modifier *is* on this item: its
 *    effective class is the configured one walked down a ladder, one step
 *    per tier band (premium → good → okay → filler). Counts of those are
 *    the displayed grade, "P2 G1 O1 F1".
 *  - Premiums together are worth more: every effective-premium credit is
 *    multiplied by how many landed. The whole sum is then multiplied by how
 *    many relevant modifiers landed — counting *affix* landings only, so
 *    the implicit and a corruption enhancement never pad that count.
 *  - A desired stat is matched wherever it landed — prefix, suffix or the
 *    implicit — and *every* landing is credited: the same stat can sit in
 *    two places (rarity as prefix and suffix, a resistance as implicit and
 *    suffix) and the second copy is as real as the first, never an unlisted
 *    extra. The wish list's affix only files the wish; `landedAffix` records
 *    where it actually sits. A tierless *affix* — a crafted (essence) mod —
 *    is placed by its roll alone, read across T1–T3; only a line with
 *    neither tier nor range is "unknown". The implicit has no tier of its
 *    own, so it is placed against the *affix* ladder of the base it sits on
 *    (`modPool`, injectable as `lookups.implicitTier`) and graded there,
 *    capped below premium; with no ladder to read it is filler. A hybrid
 *    wish ("a / b") needs every part on the same modifier.
 *
 * Rules are fingerprinted (`rulesVersion`) so old grades stay as they were
 * when the rules change; re-grading is an explicit action.
 */
import type { DesiredModifier, EffectiveClass, OutcomeTier } from "@/domain/craft";
import type { ClassCounts, GradeMatch, GradeResult } from "@/domain/grade";
import { isModifier, type ParsedItem, type ParsedModifier } from "@/domain/item-text/types";
import { templateKey } from "@/knowledge";
import type { ImpliedTier } from "@/knowledge/implied-tier";
import { defaultLookups, type GradeLookups, type StatResolver } from "./lookups";
import {
  basePointsOf,
  DEFAULT_WEIGHTS,
  effectiveClassOf,
  type GradingWeights,
  IMPLICIT_CLASS,
  IMPLICIT_TIER_SPAN,
  implicitClassOf,
  premiumSynergyAt,
  ROLL_SPAN,
  relevantMultiplierAt,
  tierFactorAt,
} from "./weights";

export interface GradeRules {
  desiredMods: DesiredModifier[];
  outcomeTiers?: OutcomeTier[];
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

/**
 * A modifier with no tier — the implicit, a crafted mod — is placed by its
 * roll alone, T1 at max down to T3 at min. Undefined without a range either.
 */
export function rollOnlyTier(roll: number | undefined): number | undefined {
  if (roll === undefined) return undefined;
  return Math.round((1 + (1 - roll) * IMPLICIT_TIER_SPAN) * 100) / 100;
}

const CLASS_LETTER: Record<EffectiveClass, string> = {
  premium: "P",
  good: "G",
  okay: "O",
  filler: "F",
  trash: "T",
};

/** "P2 G1 F1" — non-zero counts in ladder order; "nothing" when no wanted modifier landed. */
function gradeLabel(counts: ClassCounts): string {
  const parts = (Object.keys(CLASS_LETTER) as EffectiveClass[])
    .filter((c) => counts[c] > 0)
    .map((c) => `${CLASS_LETTER[c]}${counts[c]}`);
  return parts.length > 0 ? parts.join(" ") : "nothing";
}

export function rulesVersion(
  rules: GradeRules,
  weights: GradingWeights = DEFAULT_WEIGHTS,
  tag: string = defaultLookups.tag(),
): string {
  const canon = JSON.stringify({
    v: 7,
    tag,
    mods: rules.desiredMods.map((m) => [
      m.template,
      m.statRef ?? "",
      m.affix,
      m.buildPct ?? null,
      m.class,
    ]),
    weights,
  });
  // djb2 — short, stable, good enough to detect "rules changed".
  let h = 5381;
  for (let i = 0; i < canon.length; i++) h = ((h << 5) + h + canon.charCodeAt(i)) | 0;
  return (h >>> 0).toString(16);
}

const SKIP_KINDS = new Set<ParsedModifier["kind"]>(["rune", "enchant"]);

/**
 * Kinds that occupy one of the item's prefix/suffix slots. A corruption
 * enhancement sits with the explicits in the paste but is not an affix, and
 * a paste without Advanced Mod Descriptions leaves `affix` unset on ones
 * that are — so relevance reads the kind, not the parsed affix.
 */
const AFFIX_KINDS = new Set<ParsedModifier["kind"]>([
  "explicit",
  "crafted",
  "fractured",
  "desecrated",
]);

/** One place a desired stat could have landed, with what it would be worth there. */
interface Candidate {
  slot: "explicit" | "implicit";
  /** Index into `item.modifiers` or, for the implicit slot, `item.implicits`. */
  index: number;
  mod: ParsedModifier;
  roll: number | undefined;
  effectiveTier: number | undefined;
  tierFactor: number;
  /** An implicit read against the base's affix ladder; see `implicitClassOf`. */
  implied?: ImpliedTier;
}

/** Does this landing feed the relevant-count multiplier? Affix slots only. */
function isAffixSlot(c: Candidate): boolean {
  return c.slot === "explicit" && AFFIX_KINDS.has(c.mod.kind);
}

function candidatesOf(item: ParsedItem, w: GradingWeights, lookups: GradeLookups): Candidate[] {
  const out: Candidate[] = [];
  item.modifiers.forEach((mod, index) => {
    if (SKIP_KINDS.has(mod.kind) || mod.kind === "implicit") return;
    const roll = rollPosition(mod);
    const effectiveTier =
      mod.tier === undefined ? rollOnlyTier(roll) : effectiveTierOf(mod.tier, roll);
    out.push({
      slot: "explicit",
      index,
      mod,
      roll,
      effectiveTier,
      tierFactor: tierFactorAt(effectiveTier, w),
    });
  });
  item.implicits.forEach((mod, index) => {
    // The base's own ladder places it when the pool knows the family; failing
    // that, its own range does, and `implicitClassOf` keeps it filler.
    const implied = lookups.implicitTier(item.baseType, mod);
    const roll = implied ? implied.roll : rollPosition(mod);
    const effectiveTier = implied
      ? effectiveTierOf(implied.tier, implied.roll)
      : rollOnlyTier(roll);
    const candidate: Candidate = {
      slot: "implicit",
      index,
      mod,
      roll,
      effectiveTier,
      tierFactor: tierFactorAt(effectiveTier, w),
    };
    if (implied) candidate.implied = implied;
    out.push(candidate);
  });
  return out;
}

/** Every part of the wish ("a / b" for a hybrid) is carried by some line of the modifier. */
function carries(mod: ParsedModifier, desired: DesiredModifier, resolve: StatResolver): boolean {
  const desiredRef = desired.statRef ?? resolve(desired.template);
  const parts = desired.template.split(" / ");
  return parts.every((part, i) =>
    mod.lines.some((l) => {
      if (templateKey(l.template) === templateKey(part)) return true;
      // The resolver answers for the wish as a whole; only a single-part wish can use it.
      if (parts.length > 1 || i > 0) return false;
      const ref = resolve(l.template);
      return ref !== undefined && ref === desiredRef;
    }),
  );
}

/** What one landing of a wished stat earns, where it landed. */
function matchOf(desired: DesiredModifier, c: Candidate, w: GradingWeights): GradeMatch {
  const implicit = c.slot === "implicit";
  // An implicit nothing could place earns filler points, and the build share
  // does not lift it — 100% of builds want Mana, not 21 of it.
  const unplaced = implicit && !c.implied;
  const cls = unplaced ? IMPLICIT_CLASS : desired.class;
  const buildPct = unplaced ? undefined : desired.buildPct;
  const basePoints = basePointsOf(cls, buildPct, w);
  const match: GradeMatch = {
    desiredId: desired.id,
    template: desired.template,
    affix: desired.affix,
    landedAffix: implicit ? "implicit" : c.mod.affix,
    roll: c.roll,
    effectiveTier: c.effectiveTier,
    class: desired.class,
    effectiveClass: implicit
      ? implicitClassOf(desired.class, c.effectiveTier, c.implied !== undefined, w)
      : effectiveClassOf(cls, c.effectiveTier, w),
    basePoints,
    tierFactor: Math.round(c.tierFactor * 100) / 100,
    credit: Math.round(basePoints * c.tierFactor),
    modifierIndex: c.index,
  };
  if (buildPct !== undefined) match.buildPct = buildPct;
  if (c.mod.tier !== undefined) match.tier = c.mod.tier;
  if (c.implied)
    match.impliedTier = { tier: c.implied.tier, of: c.implied.of, text: c.implied.text };
  return match;
}

export function gradeWithRules(
  rules: GradeRules,
  item: ParsedItem,
  weights: GradingWeights = DEFAULT_WEIGHTS,
  lookups: GradeLookups = defaultLookups,
  now: () => string = () => new Date().toISOString(),
): GradeResult {
  const candidates = candidatesOf(item, weights, lookups);
  const used = new Set<Candidate>();
  const matches: GradeMatch[] = [];
  const missed: GradeResult["missed"] = [];
  let relevantCount = 0;

  for (const desired of rules.desiredMods) {
    // Every unused slot carrying the stat is a hit, and every hit is
    // credited — the stat can genuinely sit in two places at once. Where the
    // wish list filed it never hides a hit.
    const found = candidates.filter((c) => !used.has(c) && carries(c.mod, desired, lookups.stat));
    if (found.length === 0) {
      missed.push({ desiredId: desired.id, template: desired.template, affix: desired.affix });
      continue;
    }
    for (const c of found) {
      used.add(c);
      const match = matchOf(desired, c, weights);
      if (isAffixSlot(c) && match.effectiveClass !== "trash") relevantCount++;
      matches.push(match);
    }
  }

  const counts: ClassCounts = { premium: 0, good: 0, okay: 0, filler: 0, trash: 0 };
  for (const m of matches) counts[m.effectiveClass]++;
  const usedExplicit = new Set([...used].filter((c) => c.slot !== "implicit").map((c) => c.index));
  const extraCount = item.modifiers.filter(
    (m, i) => !usedExplicit.has(i) && !SKIP_KINDS.has(m.kind) && isModifier(m, item),
  ).length;
  // An unlisted modifier is trash by definition.
  counts.trash += extraCount;

  const premiumSynergy = premiumSynergyAt(counts.premium, weights);
  const relevantMultiplier = relevantMultiplierAt(relevantCount, weights);
  const sum = matches.reduce(
    (s, m) => s + m.credit * (m.effectiveClass === "premium" ? premiumSynergy : 1),
    0,
  );
  const score = Math.round(sum * relevantMultiplier);

  const tierCounts: Record<string, number> = {};
  for (const m of matches) {
    const k =
      m.landedAffix === "implicit" ? "implicit" : m.tier === undefined ? "?" : String(m.tier);
    tierCounts[k] = (tierCounts[k] ?? 0) + 1;
  }

  const suggestedTierId = (rules.outcomeTiers ?? [])
    .filter((t) => t.minScore !== undefined && score >= t.minScore)
    .sort((a, b) => (b.minScore ?? 0) - (a.minScore ?? 0))[0]?.id;

  return {
    score,
    label: gradeLabel(counts),
    counts,
    relevantCount,
    premiumSynergy,
    relevantMultiplier,
    matches,
    missed,
    tierCounts,
    extraCount,
    suggestedTierId,
    rulesVersion: rulesVersion(rules, weights, lookups.tag()),
    gradedAt: now(),
  };
}

/**
 * Grades against a wish list's current rules (`rulesFor` picks which).
 * Undefined when the list is empty.
 */
export function gradeItem(
  rules: GradeRules,
  item: ParsedItem,
  weights: GradingWeights = DEFAULT_WEIGHTS,
  lookups?: GradeLookups,
): GradeResult | undefined {
  if (rules.desiredMods.length === 0) return undefined;
  return gradeWithRules(rules, item, weights, lookups);
}

/** Stale: no grade where rules exist, a grade from before classes, or one under different rules. */
export function gradeIsStale(
  rules: GradeRules,
  grade: GradeResult | undefined,
  weights: GradingWeights = DEFAULT_WEIGHTS,
): boolean {
  if (!grade) return rules.desiredMods.length > 0;
  if (!isClassGrade(grade)) return true;
  return grade.rulesVersion !== rulesVersion(rules, weights);
}

/** False for a grade stored before modifier classes existed; such a grade shows as stale. */
export function isClassGrade(grade: GradeResult): boolean {
  return grade.counts !== undefined;
}
