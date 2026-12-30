// Which characters a modifier helps: guessed from its wording, corrected by the user once for every craft.
import { useCallback } from "react";
import { USES, type Use } from "@/domain/worth";
import { SETTING_KEYS, setSetting, useSetting } from "@/features/settings/settings.repo";

const WORDS: Array<[Use[], RegExp]> = [
  [["minion"], /\b(?:Minions?|Companions?|Allies)\b/i],
  [["spell"], /\bSpells?\b|\bCast Speed\b/i],
  [
    ["attack"],
    /\bAttacks?\b|\bAccuracy\b|\bMelee\b|\bBows?\b|\bPhysical Damage\b|\bProjectiles? (?:have|Damage)\b|additional (?:Arrow|Projectile)/i,
  ],
  [["attack", "spell"], /\bProjectile\b/i],
];

/** Everyone, when the wording names nobody. */
export function guessUses(ref: string): readonly Use[] {
  return WORDS.find(([, words]) => words.test(ref))?.[0] ?? USES;
}

type Corrections = Record<string, Use[]>;
const NONE: Corrections = {};

export function useModifierUses(): {
  usesOf: (ref: string) => readonly Use[];
  setUses: (ref: string, uses: Use[]) => void;
} {
  const own = useSetting<Corrections>(SETTING_KEYS.modifierUses, NONE);
  return {
    usesOf: useCallback((ref: string) => own[ref] ?? guessUses(ref), [own]),
    setUses: (ref, uses) => void setSetting(SETTING_KEYS.modifierUses, { ...own, [ref]: uses }),
  };
}
