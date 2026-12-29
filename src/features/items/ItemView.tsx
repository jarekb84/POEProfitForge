// How an item reads at rest: its name and base, its affix counts, and how a line's kind is drawn. The item in full is ItemDetail.tsx.
import {
  displayName,
  type ModifierKind,
  type ParsedItem,
  type ParsedModifier,
  prefixCount,
  suffixCount,
} from "@/domain/item-text/types";
import { type LineSlot, Pill } from "@/ui/primitives";

function rarityClass(p: ParsedItem): string {
  switch (p.rarity) {
    case "Magic":
      return "rarity-magic";
    case "Rare":
      return "rarity-rare";
    case "Unique":
      return "rarity-unique";
    default:
      return "rarity-normal";
  }
}

/**
 * Item identity: name (rarity colour) + base, on one line, or `stacked` as
 * the game's name plate has them, for a column of names. The item level is
 * on the hover.
 */
export function ItemTitle({
  item,
  showBase = true,
  stacked = false,
}: {
  item: ParsedItem;
  showBase?: boolean;
  stacked?: boolean;
}) {
  const name = displayName(item);
  // A magic item's name already says its base: stacked, the name takes both lines instead.
  const said = stacked ? name.includes(item.baseType ?? "") : item.baseType === name;
  return (
    // On one line, never narrower than its words: in a tight row it would run under the pills beside it.
    <span
      className={`row ${stacked ? "item-title--stacked" : ""}`}
      style={stacked ? undefined : { gap: 6, minWidth: "min-content" }}
    >
      <span
        className={`item-name ${rarityClass(item)}`}
        title={`${item.fullName}${item.itemLevel === undefined ? "" : `, item level ${item.itemLevel}`}`}
      >
        {name}
      </span>
      {showBase && item.baseType && !said && <span className="item-base">{item.baseType}</span>}
    </span>
  );
}

/** "T1×1 T3×2" — how many modifiers landed at each tier, best first. */
function tierSummary(item: ParsedItem): string {
  const counts = new Map<number, number>();
  for (const m of item.modifiers)
    if (m.tier !== undefined) counts.set(m.tier, (counts.get(m.tier) ?? 0) + 1);
  return [...counts.entries()]
    .sort(([a], [b]) => a - b)
    .map(([t, n]) => `T${t}×${n}`)
    .join(" ");
}

/** Compact affix summary: "2P 1S · T1×1 T3×2". */
export function AffixPills({ item, tiers = true }: { item: ParsedItem; tiers?: boolean }) {
  if (!item.hasAdvancedInfo)
    return item.modifiers.length > 0 ? (
      <Pill tone="muted">{item.modifiers.length} mods</Pill>
    ) : null;
  const p = prefixCount(item);
  const s = suffixCount(item);
  const t = tiers ? tierSummary(item) : "";
  return (
    <span className="row" style={{ gap: 3 }}>
      {p > 0 && <Pill tone="prefix">{p}P</Pill>}
      {s > 0 && <Pill tone="suffix">{s}S</Pill>}
      {t && (
        <span className="dim" style={{ fontSize: 11.5, marginLeft: 3 }} title="Tiers landed">
          {t}
        </span>
      )}
    </span>
  );
}

/** The slot badge a modifier line gets: its affix, the implicit, or R for a socketed rune. */
export function lineSlot(m: ParsedModifier, kind: "implicit" | "explicit"): LineSlot | undefined {
  if (kind === "implicit") return "implicit";
  if (m.kind === "rune") return "rune";
  return m.affix;
}

/** Kinds told by colour, as in-game, with the word on hover. */
const TINTED: Partial<Record<ModifierKind, string>> = {
  fractured: "Fractured",
  desecrated: "Desecrated",
  crafted: "Crafted",
};

/** How a line's text is drawn: its class, its hover, and the word for a kind without a colour ("(enchant)"). */
export function kindStyle(m: ParsedModifier): { className: string; title?: string; note?: string } {
  const title = TINTED[m.kind];
  if (title) return { className: `mod mod--${m.kind}`, title };
  const plain = m.kind === "explicit" || m.kind === "implicit" || m.kind === "rune";
  return { className: "mod", note: plain ? undefined : ` (${m.kind})` };
}
