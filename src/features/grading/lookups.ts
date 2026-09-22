/**
 * What grading may look up outside the item and its rules: the canonical
 * stat behind a differently-worded line, and the affix tier an untiered
 * implicit would sit at on its base. Both come from vendored data that
 * loads in the background, so both are injected — a test can be hermetic,
 * and `tag` puts the *state* of the lookups into the rules fingerprint, so
 * a grade taken before the data landed reads as stale once it has rather
 * than silently disagreeing with the next one.
 */
import type { ParsedModifier } from "@/domain/item-text/types";
import { knowledge } from "@/knowledge";
import type { ImpliedTier } from "@/knowledge/implied-tier";
import { modPool } from "@/knowledge/modpool";

export type StatResolver = (template: string) => string | undefined;

/** Where an implicit's roll sits on the base's affix ladder, when one exists. */
export type ImplicitTierResolver = (
  baseType: string | undefined,
  mod: ParsedModifier,
) => ImpliedTier | undefined;

/**
 * What grading may look up outside the item and the rules. Injected so a
 * test can be hermetic, and so the *state* of those lookups is part of the
 * fingerprint: a grade taken before the vendored data landed reads as stale
 * once it has, rather than silently disagreeing with the next one.
 */
export interface GradeLookups {
  stat: StatResolver;
  implicitTier: ImplicitTierResolver;
  /** Identifies what the lookups could answer; "" when nothing had loaded. */
  tag(): string;
}

/** The knowledge and mod-pool seams, each answering only once it has loaded. */
export const defaultLookups: GradeLookups = {
  stat: (template) =>
    knowledge.isLoaded ? knowledge.statByTemplateText(template)?.ref : undefined,
  implicitTier: (baseType, mod) => {
    if (!baseType || !modPool.isLoaded) return undefined;
    const value = mod.lines[0]?.values[0];
    if (value === undefined) return undefined;
    const template = mod.lines.map((l) => l.template).join(" / ");
    return modPool.impliedTierOf(baseType, template, value);
  },
  tag: () => modPool.version,
};

/** Nothing outside the item and the rules; the grade a hermetic test sees. */
export const NO_LOOKUPS: GradeLookups = {
  stat: () => undefined,
  implicitTier: () => undefined,
  tag: () => "",
};
