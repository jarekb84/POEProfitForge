import { useState } from "react";
import {
  displayName,
  type ParsedItem,
  type ParsedModifier,
  prefixCount,
  suffixCount,
} from "@/domain/item-text/types";
import { AffixTag, Pill } from "@/ui/primitives";

export function rarityClass(p: ParsedItem): string {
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

/** One-line item identity: name (rarity colour) + base + ilvl. */
export function ItemTitle({ item, showBase = true }: { item: ParsedItem; showBase?: boolean }) {
  const name = displayName(item);
  return (
    <span className="row" style={{ gap: 6, minWidth: 0 }}>
      <span className={`item-name ${rarityClass(item)}`} title={item.fullName}>
        {name}
      </span>
      {showBase && item.baseType && item.baseType !== name && (
        <span className="item-base">{item.baseType}</span>
      )}
      {item.itemLevel !== undefined && (
        <span className="dim" style={{ fontSize: 11 }}>
          i{item.itemLevel}
        </span>
      )}
    </span>
  );
}

/** "T1×1 T3×2" — how many modifiers landed at each tier, best first. */
export function tierSummary(item: ParsedItem): string {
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

function ModLine({ m, kind }: { m: ParsedModifier; kind: "implicit" | "explicit" }) {
  const extra = m.kind !== "explicit" && m.kind !== "implicit" ? ` (${m.kind})` : "";
  return (
    <li>
      <span
        title={m.name ? `${m.name}${m.tags.length ? ` — ${m.tags.join(", ")}` : ""}` : undefined}
      >
        <AffixTag affix={m.affix} tier={m.tier} />
      </span>
      <span className={kind === "implicit" ? "implicit" : "mod"}>
        {m.lines.map((l) => l.text).join(" / ")}
        {extra && <span className="dim">{extra}</span>}
      </span>
    </li>
  );
}

/** Everything the paste captured, laid out like the in-game tooltip. */
export function ItemDetail({ item }: { item: ParsedItem }) {
  const [raw, setRaw] = useState(false);
  return (
    <div className="stack" style={{ gap: 6 }}>
      <div className="row row--wrap" style={{ gap: 8 }}>
        {item.itemClass && <span className="dim">{item.itemClass}</span>}
        {item.quality !== undefined && <span className="dim">Q{item.quality}</span>}
        {item.requirements && <span className="dim">Req: {item.requirements}</span>}
        {item.sockets && <span className="dim">Sockets: {item.sockets}</span>}
        {item.corrupted && <span className="loss">Corrupted</span>}
        {item.mirrored && <span className="warn">Mirrored</span>}
        {item.properties.map((p) => (
          <span key={p.name} className="dim">
            {p.name}: {p.value}
          </span>
        ))}
      </div>
      {item.implicits.length > 0 && (
        <ul className="mod-list">
          {item.implicits.map((m, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: mod lists are static per paste and may repeat text
            <ModLine key={`i${i}-${m.lines[0]?.template}`} m={m} kind="implicit" />
          ))}
        </ul>
      )}
      {item.modifiers.length > 0 && (
        <ul className="mod-list">
          {item.modifiers.map((m, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: mod lists are static per paste and may repeat text
            <ModLine key={`m${i}-${m.lines[0]?.template}`} m={m} kind="explicit" />
          ))}
        </ul>
      )}
      {item.warnings.length > 0 && (
        <div className="warn" style={{ fontSize: 12 }}>
          {item.warnings.join(" ")}
        </div>
      )}
      <div>
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => setRaw((r) => !r)}>
          {raw ? "Hide raw text" : "Raw text"}
        </button>
        {raw && (
          <pre className="inset" style={{ fontSize: 11, whiteSpace: "pre-wrap", marginTop: 6 }}>
            {item.raw}
          </pre>
        )}
      </div>
    </div>
  );
}
