import { useState } from "react";
import {
  displayName,
  type ParsedItem,
  type ParsedModifier,
  prefixCount,
  scaledValuesText,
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

/**
 * Items that are notable on tiers alone — every modifier T1/T2, or several
 * T1s — regardless of what this craft is chasing. The grade only knows the
 * wish list; this stops a six-T1 ring going out the door for 75 ex.
 */
export function tierQuality(item: ParsedItem): { label: string; title: string } | undefined {
  const tiers = item.modifiers.map((m) => m.tier).filter((t): t is number => t !== undefined);
  if (tiers.length < 3) return undefined;
  const top = tiers.filter((t) => t <= 2).length;
  const t1 = tiers.filter((t) => t === 1).length;
  if (top === tiers.length)
    return {
      label: `${tiers.length}× T1/T2`,
      title:
        "Every modifier is T1 or T2 — check the market before pricing, whatever this craft was after",
    };
  if (t1 >= 3)
    return {
      label: `${t1}× T1`,
      title: `${t1} tier-1 modifiers — worth a market check even if they are not this craft's targets`,
    };
  return undefined;
}

export function TierQualityPill({ item }: { item: ParsedItem }) {
  const q = tierQuality(item);
  if (!q) return null;
  return (
    <Pill tone="gold" title={q.title}>
      ✦ {q.label}
    </Pill>
  );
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
        <AffixTag affix={kind === "implicit" ? "implicit" : m.affix} tier={m.tier} />
      </span>
      <span className={kind === "implicit" ? "implicit" : "mod"}>
        {m.lines.map((l) => l.text).join(" / ")}
        {extra && <span className="dim">{extra}</span>}
        {m.increasedPct !== undefined && (
          <span
            className="gain"
            style={{ marginLeft: 6 }}
            title={`Shown in-game with +${m.increasedPct}% catalyst quality; the raw roll is what the tier and range describe`}
          >
            → {m.lines.map((l) => scaledValuesText(l, m.increasedPct as number)).join(" / ")}
          </span>
        )}
      </span>
    </li>
  );
}

/**
 * Everything the paste captured, laid out like the in-game tooltip. Plain:
 * what changed between captures is the history's job (CaptureHistory).
 */
export function ItemDetail({ item }: { item: ParsedItem }) {
  const [raw, setRaw] = useState(false);
  return (
    <div className="stack" style={{ gap: 6 }}>
      <div className="row row--wrap" style={{ gap: 8 }}>
        {item.itemClass && <span className="dim">{item.itemClass}</span>}
        {item.catalyst ? (
          <span
            className="gain"
            title={`Catalyst quality: every ${item.catalyst.scope.replace(/ Modifiers$/, "")} modifier is ${item.catalyst.pct}% stronger than its raw roll`}
          >
            +{item.catalyst.pct}% {item.catalyst.scope}
          </span>
        ) : (
          item.quality !== undefined && <span className="dim">Q{item.quality}</span>
        )}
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
