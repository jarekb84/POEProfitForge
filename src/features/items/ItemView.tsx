import { useState } from "react";
import type { GradeResult } from "@/domain/entities";
import {
  displayName,
  type ParsedItem,
  type ParsedModifier,
  prefixCount,
  scaledValuesText,
  suffixCount,
} from "@/domain/item-text/types";
import { AffixTag, Pill } from "@/ui/primitives";
import { diffModifiers } from "./diff";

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

function ModLine({
  m,
  kind,
  entry,
}: {
  m: ParsedModifier;
  kind: "implicit" | "explicit";
  entry?: ModEntry;
}) {
  const extra = m.kind !== "explicit" && m.kind !== "implicit" ? ` (${m.kind})` : "";
  const status = entry?.status ?? "kept";
  return (
    <li className={status === "removed" ? "mod-removed" : undefined}>
      <span
        title={m.name ? `${m.name}${m.tags.length ? ` — ${m.tags.join(", ")}` : ""}` : undefined}
      >
        <AffixTag affix={kind === "implicit" ? "implicit" : m.affix} tier={m.tier} />
      </span>
      <span className={kind === "implicit" ? "implicit" : "mod"}>
        <span className={status === "removed" ? "mod-removed__text" : undefined}>
          {m.lines.map((l) => l.text).join(" / ")}
        </span>
        {extra && <span className="dim">{extra}</span>}
        {m.increasedPct !== undefined && status !== "removed" && (
          <span
            className="gain"
            style={{ marginLeft: 6 }}
            title={`Shown in-game with +${m.increasedPct}% catalyst quality; the raw roll is what the tier and range describe`}
          >
            → {m.lines.map((l) => scaledValuesText(l, m.increasedPct as number)).join(" / ")}
          </span>
        )}
        {status === "removed" && (
          <span className="loss" style={{ marginLeft: 6, fontSize: 11 }}>
            removed{entry?.wanted && <b title="The grade had counted this one"> · wanted</b>}
          </span>
        )}
        {status === "added" && (
          <span className="gain" style={{ marginLeft: 6, fontSize: 11 }}>
            new
          </span>
        )}
        {status === "changed" && entry?.was && (
          <span
            className="dim"
            style={{ marginLeft: 6, fontSize: 11 }}
            title="Roll before this capture"
          >
            was {entry.was.lines.map((l) => l.text).join(" / ")}
          </span>
        )}
      </span>
    </li>
  );
}

/** What the result is compared against: the capture before it (or the base), with its grade. */
export interface PriorCapture {
  item: ParsedItem;
  grade?: GradeResult;
}

type ModStatus = "kept" | "added" | "changed" | "removed";
interface ModEntry {
  m: ParsedModifier;
  status: ModStatus;
  /** Removed: the previous grade had matched it. Changed: the roll it had. */
  wanted?: boolean;
  was?: ParsedModifier;
}

/**
 * The explicit list with the diff folded in: removed modifiers sit in red at
 * the end of their affix group, changed ones say what they were, and — only
 * when something was removed, so a swap reads as one — new ones are marked.
 */
function modEntries(item: ParsedItem, previous: PriorCapture | undefined): ModEntry[] {
  if (!previous) return item.modifiers.map((m) => ({ m, status: "kept" }));
  const d = diffModifiers(previous.item, item);
  const wantedBefore = new Set(
    (previous.grade?.matches ?? [])
      .filter((g) => g.landedAffix !== "implicit")
      .map((g) => previous.item.modifiers[g.modifierIndex]),
  );
  const markAdded = d.removed.length > 0;
  const entries: ModEntry[] = item.modifiers.map((m) => {
    const change = d.changed.find((c) => c.after === m);
    if (change) return { m, status: "changed", was: change.before };
    if (markAdded && d.added.includes(m)) return { m, status: "added" };
    return { m, status: "kept" };
  });
  for (const m of d.removed) {
    const entry: ModEntry = { m, status: "removed", wanted: wantedBefore.has(m) };
    let at = -1;
    entries.forEach((e, i) => {
      if (e.m.affix === m.affix) at = i;
    });
    entries.splice(at + 1, 0, entry);
  }
  return entries;
}

/** Everything the paste captured, laid out like the in-game tooltip. */
export function ItemDetail({
  item,
  previous,
}: {
  item: ParsedItem;
  /** When given, the modifier list shows what changed since this capture. */
  previous?: PriorCapture;
}) {
  const [raw, setRaw] = useState(false);
  const entries = modEntries(item, previous);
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
      {entries.length > 0 && (
        <ul className="mod-list">
          {entries.map((e, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: mod lists are static per paste and may repeat text
            <ModLine key={`m${i}-${e.m.lines[0]?.template}`} m={e.m} kind="explicit" entry={e} />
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
