/**
 * The one item-text parser. Feed it what the game puts on the clipboard
 * (Ctrl+C on an item, ideally with "Advanced Mod Descriptions" on) and it
 * extracts everything it can while keeping the raw text.
 *
 * It never throws on real item text: partial results with `warnings` are the
 * contract. Callers decide whether a warning matters.
 */
import {
  type AffixKind,
  FRACTURED_LINE,
  isModifier,
  type ModifierKind,
  type ModifierLine,
  type ParsedItem,
  type ParsedModifier,
  type Rarity,
  realModifiers,
} from "./types";

const SECTION_BREAK = "--------";

const RARITIES: Record<string, Rarity> = {
  Normal: "Normal",
  Magic: "Magic",
  Rare: "Rare",
  Unique: "Unique",
  Currency: "Currency",
  Gem: "Gem",
};

/** Trailing markers the game appends to stat lines. */
const LINE_MARKERS: Array<[suffix: string, kind: ModifierKind]> = [
  [" (implicit)", "implicit"],
  [" (rune)", "rune"],
  [" (added rune)", "rune"],
  [" (enchant)", "enchant"],
  [" (desecrated)", "desecrated"],
  [" (fractured)", "fractured"],
  [" (crafted)", "crafted"],
];

/** `{ Prefix Modifier "Blazing" (Tier: 3) — Damage, Elemental, Fire }` */
const INFO_LINE = /^\{\s*(?<body>.*?)\s*\}$/;
const INFO_HEAD =
  /^(?<type>[^"(]+?)(?:\s+"(?<name>[^"]*)")?(?:\s*\(Tier:\s*(?<tier>\d+)\))?(?:\s*\(Rank:\s*(?<rank>\d+)\))?$/;

const NUMBER = /[+-]?\d+(?:\.\d+)?/g;
/** `12(11-16)` — a roll with its range, as shown by Advanced Mods. */
const ROLL_WITH_RANGE = /([+-]?\d+(?:\.\d+)?)\((-?\d+(?:\.\d+)?)-(-?\d+(?:\.\d+)?)\)/g;

export interface ParseOptions {
  /**
   * Resolves the base type of a magic item from its full name line
   * ("Blazing Topaz Ring of the Yeti" → "Topaz Ring"). Optional; without it the
   * parser makes a best-effort guess.
   */
  resolveMagicBase?: (fullName: string, itemClass?: string) => string | undefined;
}

export function parseItemText(raw: string, opts: ParseOptions = {}): ParsedItem {
  const text = raw.replace(/\r\n?/g, "\n");
  const sections = splitSections(text);
  const warnings: string[] = [];

  const item: ParsedItem = {
    raw,
    rarity: "Unknown",
    fullName: "",
    properties: [],
    implicits: [],
    modifiers: [],
    corrupted: false,
    mirrored: false,
    unidentified: false,
    hasAdvancedInfo: false,
    unparsedSections: [],
    warnings,
  };

  const header = sections[0];
  if (!header || header.length === 0) {
    warnings.push("Empty paste.");
    return item;
  }
  parseHeader(header, item, opts);

  let seenItemLevel = false;
  for (const section of sections.slice(1)) {
    const kind = classifySection(section, seenItemLevel);
    switch (kind) {
      case "itemLevel":
        seenItemLevel = true;
        parseKeyValues(section, item);
        break;
      case "keyValues":
        parseKeyValues(section, item);
        break;
      case "flags":
        for (const line of section) {
          if (line === "Corrupted") item.corrupted = true;
          else if (line === "Mirrored") item.mirrored = true;
          else if (line.startsWith("Unidentified")) item.unidentified = true;
        }
        break;
      case "note": {
        item.note = section.join("\n").replace(/^Note:\s*/, "");
        const listed = parseListedPrice(item.note);
        if (listed) item.listedPrice = listed;
        break;
      }
      case "modifiers": {
        for (const m of parseModifierSection(section, warnings)) {
          if (m.infoLine) item.hasAdvancedInfo = true;
          if (m.kind === "implicit") item.implicits.push(m);
          else item.modifiers.push(m);
        }
        break;
      }
      case "unknown":
        item.unparsedSections.push(section);
        break;
    }
  }

  // Only now is it known whether the paste describes its modifiers.
  const flavour = item.modifiers.filter((m) => !isModifier(m, item));
  if (flavour.length > 0) {
    item.flavour = flavour.flatMap((m) => m.lines.map((l) => l.raw)).join("\n");
    item.modifiers = realModifiers(item);
  }

  const gradeable = item.rarity === "Rare" || item.rarity === "Magic";
  if (gradeable && item.modifiers.length > 0 && !item.hasAdvancedInfo) {
    warnings.push(
      "No tier or prefix/suffix information — enable “Advanced Mod Descriptions” in the game's options before copying.",
    );
  }
  if (item.rarity === "Unknown") warnings.push("Could not read the item's rarity.");

  return item;
}

function splitSections(text: string): string[][] {
  const sections: string[][] = [];
  let current: string[] = [];
  for (const rawLine of text.split("\n")) {
    const line = rawLine.trim();
    if (line === SECTION_BREAK) {
      sections.push(current);
      current = [];
    } else if (line !== "") {
      current.push(line);
    }
  }
  if (current.length > 0) sections.push(current);
  return sections;
}

function parseHeader(lines: string[], item: ParsedItem, opts: ParseOptions): void {
  const rest: string[] = [];
  for (const line of lines) {
    if (line.startsWith("Item Class: ")) item.itemClass = line.slice("Item Class: ".length).trim();
    else if (line.startsWith("Rarity: ")) {
      const r = line.slice("Rarity: ".length).trim();
      item.rarity = RARITIES[r] ?? "Unknown";
    } else rest.push(line);
  }

  const cleanName = (s: string) => s.replace(/^Superior\s+/, "");
  const first = rest[0];
  const second = rest[1];

  if (first === undefined) {
    item.warnings.push("No item name found in the header.");
    return;
  }

  if (second !== undefined) {
    // Two name lines: given name + base (rare, unique, and some others).
    item.name = first;
    item.baseType = cleanName(second);
    item.fullName = first;
    return;
  }

  const full = cleanName(first);
  item.fullName = full;
  if (item.rarity === "Magic") {
    item.baseType = opts.resolveMagicBase?.(full, item.itemClass) ?? stripMagicAffixes(full);
  } else {
    item.baseType = full;
  }
}

/**
 * Best-effort base recovery for magic items without a lookup: strips a
 * trailing "of ..." suffix and, if the remaining text has more than two words,
 * the first word as a prefix. Wrong for multi-word prefixes or single-word
 * bases — which is why callers should pass `resolveMagicBase`.
 */
function stripMagicAffixes(full: string): string {
  let s = full.replace(/\s+of\s+.+$/i, "");
  const words = s.split(/\s+/);
  if (words.length > 2) s = words.slice(1).join(" ");
  return s;
}

type SectionKind = "itemLevel" | "keyValues" | "flags" | "note" | "modifiers" | "unknown";

// "Fractured Item" says nothing its fractured modifier does not.
const FLAG_LINES = new Set(["Corrupted", "Mirrored", FRACTURED_LINE]);

function classifySection(section: string[], seenItemLevel: boolean): SectionKind {
  const first = section[0] ?? "";
  if (section.some((l) => l.startsWith("Item Level: "))) return "itemLevel";
  if (first.startsWith("Note: ")) return "note";
  if (section.every((l) => FLAG_LINES.has(l) || l.startsWith("Unidentified"))) return "flags";
  if (section.some((l) => l.startsWith("{") && l.endsWith("}"))) return "modifiers";
  if (section.some((l) => LINE_MARKERS.some(([suffix]) => l.endsWith(suffix)))) return "modifiers";
  if (first.startsWith("Requires") || first.startsWith("Sockets: ")) return "keyValues";
  if (!seenItemLevel && section.every((l) => /^[A-Za-z' ()]+: /.test(l))) return "keyValues";
  // After item level, anything not recognized above is modifier text in
  // non-advanced pastes, or flavour text, which `isModifier` tells apart once
  // the whole paste is read.
  return seenItemLevel ? "modifiers" : "unknown";
}

function parseKeyValues(section: string[], item: ParsedItem): void {
  for (const line of section) {
    const m = /^(?<key>[^:]+):\s*(?<value>.*)$/.exec(line);
    if (!m?.groups) {
      if (item.requirements !== undefined) item.requirements += `\n${line}`;
      continue;
    }
    const key = m.groups.key ?? "";
    const value = m.groups.value ?? "";
    const augmented = value.includes("(augmented)");
    const clean = value.replace(/\s*\(augmented\)/g, "").trim();
    if (key === "Item Level") item.itemLevel = Number.parseInt(clean, 10);
    else if (key === "Quality") item.quality = Number.parseInt(clean.replace(/[+%]/g, ""), 10);
    else if (key.startsWith("Quality (")) {
      // Catalyst quality: "Quality (Mana Modifiers): +20%".
      const pct = Number.parseInt(clean.replace(/[+%]/g, ""), 10);
      item.quality = pct;
      item.catalyst = { scope: key.slice("Quality (".length).replace(/\)$/, ""), pct };
    } else if (key.startsWith("Requires")) item.requirements = clean;
    else if (key === "Sockets") item.sockets = clean;
    else item.properties.push({ name: key, value: clean, augmented });
  }
}

function parseModifierSection(section: string[], warnings: string[]): ParsedModifier[] {
  const mods: ParsedModifier[] = [];
  let current: ParsedModifier | undefined;

  for (const line of section) {
    const info = INFO_LINE.exec(line);
    if (info?.groups) {
      current = parseInfoLine(info.groups.body ?? "", line, warnings);
      mods.push(current);
      continue;
    }
    const { text, kind } = stripMarker(line);
    const parsedLine = parseModifierLine(text);

    const attachToBlock =
      current?.infoLine !== undefined &&
      (current.lines.length === 0 || kind === "explicit" || kind === current.kind);

    if (current && attachToBlock) {
      if (kind !== "explicit" && current.kind === "explicit") current.kind = kind;
      current.lines.push(parsedLine);
    } else {
      // Non-advanced paste (or a stray line): one modifier per stat line.
      current = { kind, tags: [], lines: [parsedLine] };
      mods.push(current);
    }
  }

  return mods.filter((m) => m.lines.length > 0);
}

function parseInfoLine(body: string, infoLine: string, warnings: string[]): ParsedModifier {
  // Body: `Prefix Modifier "Blazing" (Tier: 3) — Damage, Elemental, Fire — 20% Increased`
  const [head = "", ...restParts] = body.split("—").map((s) => s.trim());
  const increased = restParts.map((p) => /^(\d+)% Increased$/.exec(p)?.[1]).find(Boolean);
  const tags = restParts
    .filter((p) => !/^\d+% Increased$/.test(p))
    .flatMap((p) => p.split(",").map((t) => t.trim()))
    .filter(Boolean);

  const mod: ParsedModifier = { kind: "explicit", tags, lines: [], infoLine };
  if (increased) mod.increasedPct = Number.parseInt(increased, 10);
  const m = INFO_HEAD.exec(head);
  if (!m?.groups) {
    warnings.push(`Unrecognized modifier info line: ${infoLine}`);
    mod.kind = "unknown";
    return mod;
  }
  let type = (m.groups.type ?? "").trim();
  if (type.startsWith("Fractured ")) {
    type = type.slice("Fractured ".length);
    mod.kind = "fractured";
  } else if (type.startsWith("Desecrated ")) {
    type = type.slice("Desecrated ".length);
    mod.kind = "desecrated";
  } else if (type.startsWith("Crafted ")) {
    type = type.slice("Crafted ".length);
    mod.kind = "crafted";
  }
  const affix = affixFromType(type);
  if (affix) mod.affix = affix;
  else if (type === "Implicit Modifier") mod.kind = "implicit";
  else if (type === "Enhancement") mod.kind = "enchant";
  else if (type === "Corruption Enhancement") mod.kind = "corrupted";
  else if (type === "Rune Modifier") mod.kind = "rune";
  else if (type !== "Modifier" && type !== "Unique Modifier") {
    warnings.push(`Unknown modifier type: ${type}`);
  }

  if (m.groups.name) mod.name = m.groups.name;
  if (m.groups.tier) mod.tier = Number.parseInt(m.groups.tier, 10);
  return mod;
}

function affixFromType(type: string): AffixKind | undefined {
  if (type === "Prefix Modifier") return "prefix";
  if (type === "Suffix Modifier") return "suffix";
  return undefined;
}

function stripMarker(line: string): { text: string; kind: ModifierKind } {
  let text = line;
  let kind: ModifierKind = "explicit";
  for (const [suffix, k] of LINE_MARKERS) {
    if (text.endsWith(suffix)) {
      text = text.slice(0, -suffix.length);
      kind = k;
      break;
    }
  }
  text = text.replace(/\s*—\s*Unscalable Value$/, "");
  return { text: text.trim(), kind };
}

export function parseModifierLine(rawLine: string): ModifierLine {
  const ranges: ModifierLine["ranges"] = [];
  const text = rawLine
    .replace(ROLL_WITH_RANGE, (_, value: string, min: string, max: string) => {
      ranges.push({ min: Number(min), max: Number(max) });
      return value;
    })
    .trim();
  const values = (text.match(NUMBER) ?? []).map(Number);
  const template = text.replace(NUMBER, "#");
  return { raw: rawLine, text, template, values, ranges };
}

/** Normalizes any modifier text to the "#"-template form used by the stat data. */
export function toTemplate(text: string): string {
  return text.replace(ROLL_WITH_RANGE, "$1").replace(NUMBER, "#").trim();
}

/** Quick check used by paste handlers: does this clipboard text look like an item? */
export function looksLikeItemText(text: string): boolean {
  return /^\s*Item Class: /m.test(text) || /^\s*Rarity: /m.test(text);
}

/** `~b/o 15 divine` / `~price 2.5 exalted` — the trade site's note grammar. */
const LISTED_PRICE = /^~(?:b\/o|price)\s+(\d+(?:\.\d+)?)\s+([a-z][a-z0-9-]*)/i;

export function parseListedPrice(note: string): { amount: number; tag: string } | undefined {
  const m = LISTED_PRICE.exec(note.trim());
  if (!m?.[1] || !m[2]) return undefined;
  const amount = Number(m[1]);
  if (!Number.isFinite(amount) || amount <= 0) return undefined;
  return { amount, tag: m[2].toLowerCase() };
}
