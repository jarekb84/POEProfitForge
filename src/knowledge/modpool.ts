/**
 * What can roll on a base: the modifier families a base's tags admit, each
 * with its tiers ranked the way the game numbers them (highest required
 * level first). Answers come from the vendored RePoE poe2 export
 * (./vendor/repoe/VERSION.json); the seam is the same shape as `knowledge`
 * and loads its ~1 MB lazily on first use — only the research tab asks.
 */

import { toTemplate } from "@/domain/item-text/parse";
import type { AffixKind } from "@/domain/item-text/types";
import { type ImpliedTier, impliedTier } from "./implied-tier";
import { templateKey } from "./index";
import VERSION from "./vendor/repoe/VERSION.json";

interface RawMod {
  id: string;
  group: string;
  affix: AffixKind;
  level: number;
  /** Game text with ranges: "+(150-174) to maximum Life"; hybrids have several lines. */
  text: string;
  domain: "item" | "desecrated";
  essenceOnly: boolean;
  /** Ordered [tag, weight]: the first tag the base has decides; 0 excludes. */
  weights: Array<[string, number]>;
}

interface RawBase {
  name: string;
  class: string;
  tags: string[];
}

export interface PoolTier {
  id: string;
  /** Required level; the ranking key. */
  level: number;
  /** Game text with ranges, markup stripped. */
  text: string;
  weight: number;
}

/** One modifier family as it can roll on a given base, T1 first. */
export interface PoolFamily {
  group: string;
  affix: AffixKind;
  domain: "item" | "desecrated";
  /** "# to maximum Life"; hybrid lines joined with " / ". */
  template: string;
  tiers: PoolTier[];
}

export interface PoolBase {
  name: string;
  class: string;
  tags: string[];
}

/**
 * One attribute flavour of an item class — "Strength / Intelligence" helmets.
 * The flavour, not the individual base, is what decides which modifiers can
 * roll, so it is what the wish list is seeded from. `base` is the plainest
 * base carrying it: no karui/vaal/runeforged extras to skew the pool.
 */
export interface PoolSubtype {
  /** "str_int", or "" for a class with no attribute split (rings, belts). */
  key: string;
  label: string;
  base: string;
  /** How many bases in the class share it. */
  count: number;
}

/** Item classes the game has but nothing is ever crafted on. */
const HIDDEN_CLASSES = new Set(["HiddenItem"]);

const ATTR_TAG = /^((?:str|dex|int)(?:_(?:str|dex|int))*)_(?:armour|shield)$/;
const ATTR_NAME: Record<string, string> = {
  str: "Strength",
  dex: "Dexterity",
  int: "Intelligence",
};

/** The attribute flavour a base's tags declare: "str_int", or "" for none. */
export function attributeKey(tags: string[]): string {
  for (const t of tags) {
    const m = ATTR_TAG.exec(t);
    if (m?.[1]) return m[1];
  }
  return "";
}

/** "str_int" → "Strength / Intelligence"; "" → "Any". */
export function attributeLabel(key: string): string {
  if (!key) return "Any";
  return key
    .split("_")
    .map((a) => ATTR_NAME[a] ?? a)
    .join(" / ");
}

class ModPool {
  private loading: Promise<void> | undefined;
  private mods: RawMod[] = [];
  private bases: RawBase[] = [];
  private baseByName = new Map<string, RawBase>();
  /** familiesFor is a full scan of ~2900 mods; grading asks per implicit. */
  private familyCache = new Map<string, PoolFamily[]>();

  load(): Promise<void> {
    if (!this.loading) this.loading = this.doLoad();
    return this.loading;
  }

  get isLoaded(): boolean {
    return this.mods.length > 0;
  }

  private async doLoad(): Promise<void> {
    const [mods, bases] = await Promise.all([
      import("./vendor/repoe/mods.json").then((m) => m.default as RawMod[]),
      import("./vendor/repoe/bases.json").then((m) => m.default as RawBase[]),
    ]);
    this.mods = mods;
    this.bases = bases;
    for (const b of bases) this.baseByName.set(b.name, b);
  }

  baseNamed(name: string): PoolBase | undefined {
    return this.baseByName.get(name);
  }

  /** The vendored export this answer came from; part of a grade's fingerprint. */
  get version(): string {
    return this.isLoaded ? VERSION.commit : "";
  }

  /** Item classes anything is crafted on, alphabetical. */
  classes(): string[] {
    const out = new Set<string>();
    for (const b of this.bases) if (!HIDDEN_CLASSES.has(b.class)) out.add(b.class);
    return [...out].sort();
  }

  /**
   * The attribute flavours of an item class, each with the plainest base
   * carrying it. A class with no attribute split answers with one entry.
   */
  subtypesFor(itemClass: string): PoolSubtype[] {
    const byKey = new Map<string, { base: RawBase; count: number }>();
    for (const b of this.bases) {
      if (b.class !== itemClass) continue;
      const key = attributeKey(b.tags);
      const seen = byKey.get(key);
      if (!seen) {
        byKey.set(key, { base: b, count: 1 });
        continue;
      }
      seen.count++;
      // Plainest wins: fewest tags, then alphabetical, so the pool is the
      // class's own and not some league base's extra rolls.
      const plainer =
        b.tags.length < seen.base.tags.length ||
        (b.tags.length === seen.base.tags.length && b.name < seen.base.name);
      if (plainer) seen.base = b;
    }
    return [...byKey.entries()]
      .map(([key, v]) => ({ key, label: attributeLabel(key), base: v.base.name, count: v.count }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }

  /**
   * The affix family a stat could have rolled as on this base — how an
   * implicit gets a tier. Ordinary (item-domain) families only.
   */
  familyFor(baseName: string, template: string): PoolFamily | undefined {
    const key = templateKey(template);
    return this.familiesFor(baseName)?.find(
      (f) => f.domain === "item" && templateKey(f.template) === key,
    );
  }

  /** Where `value` would sit on that family's tier ladder. */
  impliedTierOf(baseName: string, template: string, value: number): ImpliedTier | undefined {
    const fam = this.familyFor(baseName, template);
    return fam ? impliedTier(fam, value) : undefined;
  }

  /** Bases whose name contains every query word, optionally within one item class. */
  searchBases(query: string, limit = 12, itemClass?: string): PoolBase[] {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const out: PoolBase[] = [];
    for (const b of this.bases) {
      if (itemClass && b.class !== itemClass) continue;
      const n = b.name.toLowerCase();
      if (!words.every((w) => n.includes(w))) continue;
      out.push(b);
      if (out.length >= limit) break;
    }
    return out;
  }

  /**
   * The families that can roll on a base through ordinary currency: item-domain,
   * not essence-only, spawn weight above zero for the base's tags. Desecrated
   * families are listed too (`domain`), so callers can offer them separately.
   * Undefined for a base the data does not know.
   */
  familiesFor(baseName: string): PoolFamily[] | undefined {
    const cached = this.familyCache.get(baseName);
    if (cached) return cached;
    const base = this.baseByName.get(baseName);
    if (!base) return undefined;
    const tags = new Set(base.tags);
    const byGroup = new Map<string, PoolFamily>();
    for (const m of this.mods) {
      if (m.essenceOnly) continue;
      const weight = spawnWeight(m, tags);
      if (weight <= 0) continue;
      const key = `${m.domain}:${m.affix}:${m.group}`;
      let fam = byGroup.get(key);
      if (!fam) {
        fam = { group: m.group, affix: m.affix, domain: m.domain, template: "", tiers: [] };
        byGroup.set(key, fam);
      }
      fam.tiers.push({ id: m.id, level: m.level, text: m.text, weight });
    }
    const out = [...byGroup.values()];
    for (const fam of out) {
      fam.tiers.sort((a, b) => b.level - a.level || a.id.localeCompare(b.id));
      fam.template = templateOf(fam.tiers[0]?.text ?? "");
    }
    out.sort(
      (a, b) =>
        a.domain.localeCompare(b.domain) ||
        a.affix.localeCompare(b.affix) ||
        a.template.localeCompare(b.template),
    );
    this.familyCache.set(baseName, out);
    return out;
  }
}

/** The game's rule: the first listed tag the base carries decides the weight. */
function spawnWeight(mod: RawMod, tags: Set<string>): number {
  for (const [tag, weight] of mod.weights) if (tags.has(tag)) return weight;
  return 0;
}

/** "+(150-174) to maximum Life" → "# to maximum Life"; hybrid lines joined with " / ". */
export function templateOf(text: string): string {
  return text
    .split("\n")
    .map((line) => toTemplate(line.replace(/\((-?\d+(?:\.\d+)?)-(-?\d+(?:\.\d+)?)\)/g, "$1")))
    .filter(Boolean)
    .join(" / ");
}

export const modPool = new ModPool();
