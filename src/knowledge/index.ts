/**
 * The one seam for item/modifier knowledge. The app asks "what modifiers
 * exist", "what bases exist", "what is this currency's icon", "build me a
 * trade search" here and nowhere else. Today the answers come from vendored
 * Exiled Exchange 2 data (see ./vendor/ee2/VERSION.json); that can change
 * without touching callers.
 *
 * Data loads lazily on first use — it is ~2.5 MB of text and most screens never
 * need it.
 */
import type { CurrencyName } from "@/domain/money";
import { LEAGUE_MATERIALS } from "./league-materials";

interface StatEntry {
  /** Canonical text with "#" placeholders: "#% to Cold Resistance". */
  ref: string;
  /** Every text form the game may print for this stat, "#"-templated. */
  matchers: string[];
  /** Official trade stat ids by scope: { explicit: ["explicit.stat_..."], ... }. A local and a global form share one entry. */
  tradeIds: Record<string, string[]>;
  id?: string;
}

interface BaseEntry {
  name: string;
  /** Item category as EE2 names it: "Ring", "Body Armour", ... */
  category: string;
  icon?: string;
}

interface CurrencyEntry {
  name: CurrencyName;
  category: string;
  icon?: string;
  /** poe.ninja / trade exchange id, e.g. "divine". */
  tradeTag?: string;
  /** Set for a material only one challenge league has (its base name): see league-materials.ts. */
  league?: string;
}

interface RawStat {
  ref: string;
  matchers: Array<{ string: string; negate?: boolean }>;
  trade?: { ids?: Record<string, string[]> };
  id?: string;
}

/** A line of the stats file: a stat, or several that read alike (local and global evasion). */
type RawStatLine = RawStat | { stats: RawStat[] };

interface RawItem {
  name: string;
  refName: string;
  namespace: "ITEM" | "UNIQUE" | "GEM";
  icon?: string;
  tradeTag?: string;
  craftable?: { category: string };
}

const EQUIPMENT_CATEGORIES = new Set([
  "Ring",
  "Amulet",
  "Belt",
  "Body Armour",
  "Helmet",
  "Gloves",
  "Boots",
  "Shield",
  "Buckler",
  "Focus",
  "Quiver",
  "Jewel",
  "Charm",
  "Talisman",
  "Wand",
  "Staff",
  "Sceptre",
  "Bow",
  "Crossbow",
  "Spear",
  "Flail",
  "Dagger",
  "One Hand Mace",
  "Two Hand Mace",
  "One Hand Sword",
  "Two Hand Sword",
  "One Hand Axe",
  "Two Hand Axe",
  "Warstaff",
  "Flask",
  "Relic",
]);

/**
 * EE2 categories that count as crafting materials. "Currency" already covers
 * essences, catalysts, liquid emotions and abyssal bones; "SoulCore" holds
 * runes, soul cores and idols; "MapFragment" the fragments.
 */
const MATERIAL_CATEGORIES: ReadonlySet<string> = new Set([
  "Currency",
  "Omen",
  "SoulCore",
  "MapFragment",
]);

/** Most-used materials float to the top of pickers. Order matters. */
const COMMON_CURRENCY: CurrencyName[] = [
  "Divine Orb",
  "Exalted Orb",
  "Chaos Orb",
  "Regal Orb",
  "Orb of Alchemy",
  "Orb of Augmentation",
  "Orb of Transmutation",
  "Orb of Annulment",
  "Vaal Orb",
  "Greater Exalted Orb",
  "Perfect Exalted Orb",
  "Greater Regal Orb",
  "Perfect Regal Orb",
  "Greater Chaos Orb",
  "Perfect Chaos Orb",
  "Fracturing Orb",
  "Orb of Chance",
  "Mirror of Kalandra",
];

class Knowledge {
  private loading: Promise<void> | undefined;
  private stats: StatEntry[] = [];
  private statByTemplate = new Map<string, StatEntry>();
  private statByRef = new Map<string, StatEntry>();
  private statByTradeId = new Map<string, StatEntry>();
  /** Templates that say the opposite of their stat: "#% reduced …" of "#% increased …". */
  private negated = new Set<string>();
  private bases: BaseEntry[] = [];
  private baseByName = new Map<string, BaseEntry>();
  private currencies: CurrencyEntry[] = [];
  private currencyByName = new Map<string, CurrencyEntry>();
  private currencyByTradeTag = new Map<string, CurrencyEntry>();

  /** Resolves once the vendored data is parsed. Safe to call repeatedly. */
  load(): Promise<void> {
    if (!this.loading) this.loading = this.doLoad();
    return this.loading;
  }

  get isLoaded(): boolean {
    return this.stats.length > 0;
  }

  private async doLoad(): Promise<void> {
    const [statsText, itemsText] = await Promise.all([
      import("./vendor/ee2/stats.ndjson?raw").then((m) => m.default),
      import("./vendor/ee2/items.ndjson?raw").then((m) => m.default),
    ]);
    this.ingestStats(statsText);
    this.ingestItems(itemsText);
  }

  private ingestStats(text: string): void {
    for (const line of text.split("\n")) {
      if (!line.trim()) continue;
      const raw = JSON.parse(line) as RawStatLine;
      for (const stat of "stats" in raw ? raw.stats : [raw]) this.ingestStat(stat);
    }
  }

  private ingestStat(raw: RawStat): void {
    const known = this.statByRef.get(raw.ref);
    const entry: StatEntry = known ?? { ref: raw.ref, matchers: [], tradeIds: {}, id: raw.id };
    if (!known) {
      this.stats.push(entry);
      this.statByRef.set(raw.ref, entry);
    }
    for (const [scope, ids] of Object.entries(raw.trade?.ids ?? {})) {
      entry.tradeIds[scope] = [...new Set([...(entry.tradeIds[scope] ?? []), ...ids])];
      for (const id of ids) this.statByTradeId.set(id, entry);
    }
    for (const m of [...raw.matchers, { string: raw.ref, negate: false }]) {
      if (!entry.matchers.includes(m.string)) entry.matchers.push(m.string);
      const key = templateKey(m.string);
      // A wording two stats share is the one's whose own name it is: "increased Rarity of Items
      // found" is the item's, though the map modifier also answers to it and comes first.
      if (!this.statByTemplate.has(key) || m.string === raw.ref)
        this.statByTemplate.set(key, entry);
      if (m.negate) this.negated.add(key);
    }
  }

  private ingestItems(text: string): void {
    for (const line of text.split("\n")) {
      if (!line.trim()) continue;
      const raw = JSON.parse(line) as RawItem;
      const category = raw.craftable?.category;
      if (raw.namespace !== "ITEM" || !category) continue;
      const icon = raw.icon && raw.icon !== "%NOT_FOUND%" ? raw.icon : undefined;
      if (EQUIPMENT_CATEGORIES.has(category)) {
        const entry: BaseEntry = { name: raw.name, category, icon };
        this.bases.push(entry);
        this.baseByName.set(raw.name, entry);
      } else if (MATERIAL_CATEGORIES.has(category)) {
        if (this.currencyByName.has(raw.name)) continue;
        const entry: CurrencyEntry = { name: raw.name, category, icon, tradeTag: raw.tradeTag };
        this.currencies.push(entry);
        this.currencyByName.set(raw.name, entry);
        if (raw.tradeTag) this.currencyByTradeTag.set(raw.tradeTag, entry);
      }
    }
    this.ingestLeagueMaterials();
    const rank = new Map(COMMON_CURRENCY.map((n, i) => [n, i]));
    this.currencies.sort((a, b) => {
      const ra = rank.get(a.name) ?? 1e9;
      const rb = rank.get(b.name) ?? 1e9;
      return ra !== rb ? ra - rb : a.name.localeCompare(b.name);
    });
  }

  /** Hand-kept league families, after the vendored data: a name it already has is the base game's now. */
  private ingestLeagueMaterials(): void {
    for (const family of LEAGUE_MATERIALS) {
      for (const item of family.items) {
        if (this.currencyByName.has(item.name)) continue;
        const entry: CurrencyEntry = { ...item, category: family.label, league: family.league };
        this.currencies.push(entry);
        this.currencyByName.set(item.name, entry);
        this.currencyByTradeTag.set(item.tradeTag, entry);
      }
    }
  }

  /* ------------------------------ stats ------------------------------ */

  /** Fuzzy-ish search: every query word must appear; word-start hits rank higher. */
  searchStats(query: string, limit = 15): StatEntry[] {
    return rankSearch(this.stats, query, (s) => s.ref, limit);
  }

  /** Lookup by "#"-template (any matcher form or the canonical ref), case-insensitive. */
  statByTemplateText(template: string): StatEntry | undefined {
    return this.statByTemplate.get(templateKey(template));
  }

  /** The stat a trade search names by id ("explicit.stat_1202301673"). */
  statByTradeStatId(id: string): StatEntry | undefined {
    return this.statByTradeId.get(id);
  }

  /** True for a line that counts against its stat: "#% reduced …" where the stat is "#% increased …". */
  isNegated(template: string): boolean {
    return this.negated.has(templateKey(template));
  }

  /** Trade stat id for a stat in a given scope, falling back sensibly. */
  tradeStatId(stat: StatEntry, scope = "explicit"): string | undefined {
    return (
      stat.tradeIds[scope]?.[0] ??
      stat.tradeIds.explicit?.[0] ??
      Object.values(stat.tradeIds).flat()[0]
    );
  }

  /* ------------------------------ bases ------------------------------ */

  searchBases(query: string, limit = 15, category?: string): BaseEntry[] {
    const pool = category ? this.bases.filter((b) => b.category === category) : this.bases;
    return rankSearch(pool, query, (b) => b.name, limit);
  }

  baseNamed(name: string): BaseEntry | undefined {
    return this.baseByName.get(name);
  }

  /**
   * "Blazing Topaz Ring of the Yeti" → "Topaz Ring". Picks the longest known
   * base contained in the name, preferring the item's class when known.
   */
  resolveMagicBase(fullName: string, itemClass?: string): string | undefined {
    let best: BaseEntry | undefined;
    let bestInClass = false;
    for (const b of this.bases) {
      if (!containsWord(fullName, b.name)) continue;
      const inClass = itemClass ? categoryMatchesClass(b.category, itemClass) : false;
      const better =
        !best ||
        (inClass && !bestInClass) ||
        (inClass === bestInClass && b.name.length > best.name.length);
      if (better) {
        best = b;
        bestInClass = inClass;
      }
    }
    return best?.name;
  }

  /* ----------------------------- currency ---------------------------- */

  /**
   * Materials whose names match. A league-only material is offered only when
   * `leagueBase` (the selected league without "HC"/"SSF") is its league.
   */
  searchCurrency(query: string, limit = 15, leagueBase?: string): CurrencyEntry[] {
    const pool = this.currencies.filter((c) => !c.league || c.league === leagueBase);
    if (!query.trim()) return pool.slice(0, limit);
    return rankSearch(pool, query, (c) => c.name, limit);
  }

  currencyNamed(name: CurrencyName): CurrencyEntry | undefined {
    return this.currencyByName.get(name);
  }

  currencyIcon(name: CurrencyName): string | undefined {
    return this.currencyByName.get(name)?.icon;
  }

  /** The currency behind a trade tag as typed in item notes ("~b/o 15 divine"). */
  currencyForTradeTag(tag: string): CurrencyEntry | undefined {
    return this.currencyByTradeTag.get(tag.toLowerCase());
  }
}

/** Case- and whitespace-insensitive key for template lookups. */
export function templateKey(template: string): string {
  return template.toLowerCase().replace(/\s+/g, " ").trim();
}

function containsWord(haystack: string, needle: string): boolean {
  const i = haystack.indexOf(needle);
  if (i < 0) return false;
  const before = i === 0 ? " " : haystack[i - 1];
  const after = i + needle.length >= haystack.length ? " " : haystack[i + needle.length];
  return before === " " && after === " ";
}

/** "Rings" ~ "Ring", "Body Armours" ~ "Body Armour", "Foci" ~ "Focus", "Staves" ~ "Staff". */
export function categoryMatchesClass(category: string, itemClass: string): boolean {
  const squash = (s: string) => s.toLowerCase().replace(/\s+/g, "");
  // Plural item-class names the simple rules below get wrong.
  const IRREGULAR: Record<string, string> = {
    focus: "focus",
    foci: "focus",
    staff: "staff",
    staves: "staff",
    warstaff: "warstaff",
    warstaves: "warstaff",
    quarterstaves: "warstaff",
  };
  const singular = (s: string) => {
    const k = squash(s);
    return (
      IRREGULAR[k] ??
      k
        .replace(/ies$/, "y")
        .replace(/(ch|sh|x|z)es$/, "$1")
        .replace(/s$/, "")
    );
  };
  return singular(category) === singular(itemClass);
}

function rankSearch<T>(pool: T[], query: string, text: (t: T) => string, limit: number): T[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return pool.slice(0, limit);
  const scored: Array<{ t: T; score: number }> = [];
  for (const t of pool) {
    const s = text(t).toLowerCase();
    // Every word must appear. Rank by how much of the text the query covers
    // (so "# to maximum Life" beats "Life Leech can Overflow Maximum Life"),
    // with a small bonus for whole-word hits and for words in query order.
    let matched = 0;
    let boundary = 0;
    let last = -1;
    let inOrder = true;
    let ok = true;
    for (const w of words) {
      const i = s.indexOf(w);
      if (i < 0) {
        ok = false;
        break;
      }
      matched += w.length;
      if (i === 0 || s[i - 1] === " " || s[i - 1] === "#") boundary++;
      if (i < last) inOrder = false;
      last = i;
    }
    if (!ok) continue;
    const coverage = matched / s.length;
    scored.push({ t, score: coverage + boundary * 0.05 + (inOrder ? 0.05 : 0) });
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((x) => x.t);
}

export const knowledge = new Knowledge();
