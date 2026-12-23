import { useState } from "react";
import type { Craft, ModifierClass } from "@/domain/craft";
import type { GradeResult } from "@/domain/grade";
import {
  displayName,
  isModifier,
  type ModifierKind,
  type ParsedItem,
  type ParsedModifier,
  prefixCount,
  scaledValuesText,
  suffixCount,
} from "@/domain/item-text/types";
import { ClassMark, ClassPicker } from "@/features/grading/ClassPicker";
import { rollPosition } from "@/features/grading/grade";
import { type ItemPoints, pointsOf, worthShowing } from "@/features/pricing/points";
import type { WeightedBuild } from "@/features/pricing/score";
import { WeighCell } from "@/features/worth/WeighCell";
import { IconCopy } from "@/ui/icons";
import { AffixTag, type LineSlot, Pill, SlotPill } from "@/ui/primitives";
import { useToast } from "@/ui/toast";
import { CreditCells, matchFor, PointCells, RollCell, ScoreRow, SumRow } from "./ModCells";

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

/** One-line item identity: name (rarity colour) + base + ilvl. */
export function ItemTitle({ item, showBase = true }: { item: ParsedItem; showBase?: boolean }) {
  const name = displayName(item);
  return (
    // Never narrower than its words: in a tight row it would run under the pills beside it.
    <span className="row" style={{ gap: 6, minWidth: "min-content" }}>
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
function tierSummary(item: ParsedItem): string {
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
function tierQuality(item: ParsedItem): { label: string; title: string } | undefined {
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

/** What a line's tag control does: files the modifier on the craft's wish list with that class. */
export type TagModifier = (mod: ParsedModifier, cls: ModifierClass) => void;

function ModLine({
  m,
  kind,
  grade,
  points,
  weigh,
  index,
  onTag,
}: {
  m: ParsedModifier;
  kind: "implicit" | "explicit";
  grade?: GradeResult;
  /** In place of the grade's cells: what the line is worth to a build. */
  points?: ItemPoints;
  /** The points open the weight behind them. */
  weigh?: { craft: Craft; build: WeightedBuild };
  index: number;
  onTag?: TagModifier;
}) {
  const style = kindStyle(m);
  const match = matchFor(grade, kind, index);
  const worth = points && worthShowing(points, m);
  const taggable =
    onTag && grade && !match && kind === "explicit" && m.kind !== "rune" && m.kind !== "enchant";
  return (
    <li>
      <span
        title={m.name ? `${m.name}${m.tags.length ? ` — ${m.tags.join(", ")}` : ""}` : undefined}
      >
        <AffixTag affix={lineSlot(m, kind)} tier={m.tier} />
      </span>
      <RollCell roll={rollPosition(m)} />
      <span className={kind === "implicit" ? "implicit" : style.className} title={style.title}>
        {m.lines.map((l) => l.text).join(" / ")}
        {style.note && <span className="dim">{style.note}</span>}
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
      {worth && weigh ? (
        <>
          <span />
          <WeighCell {...weigh} mod={m} worth={worth} />
        </>
      ) : points ? (
        <PointCells points={worth} />
      ) : taggable ? (
        <UnlistedCells onTag={(cls) => onTag(m, cls)} />
      ) : (
        grade && <CreditCells match={match} />
      )}
    </li>
  );
}

/** An unlisted line is trash by default; the picker appears on hover to file it with a class. */
function UnlistedCells({ onTag }: { onTag: (cls: ModifierClass) => void }) {
  return (
    <>
      <span className="r mod-line__tag">
        <ClassPicker
          size="xs"
          value={undefined}
          onChange={onTag}
          title="Add to the wish list as…"
        />
      </span>
      <span className="r dim">
        <ClassMark
          cls="trash"
          title="Not on the wish list — trash by default. Hover the line to tag it."
        />
      </span>
    </>
  );
}

/**
 * Everything the paste captured, laid out like the in-game tooltip, each
 * modifier with its roll. With a grade, every line the grade counted shows
 * its build share and credit, and the score closes the column — that is the
 * whole "wanted" story. What changed between captures is the history's job
 * (CaptureHistory).
 */
export function ItemDetail({
  item,
  grade,
  build,
  craft,
  onTag,
}: {
  item: ParsedItem;
  grade?: GradeResult;
  /** Show what each line is worth to this build instead of the grade. */
  build?: WeightedBuild;
  /** With `build`: its weights can be changed from the lines. */
  craft?: Craft;
  /** When given, an unlisted line can be filed on the wish list from here. */
  onTag?: TagModifier;
}) {
  const points = build && pointsOf(item, build);
  const weigh = build && craft && { craft, build };
  const [raw, setRaw] = useState(false);
  const toast = useToast();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(item.raw);
      toast.notify("Copied.");
    } catch {
      toast.error("Couldn't copy — select the raw text and copy it by hand.");
    }
  };
  return (
    <div className="stack" style={{ gap: 6 }}>
      <div className="row row--wrap" style={{ gap: 8 }}>
        {item.itemClass && <span className="dim">{item.itemClass}</span>}
        {item.catalyst ? (
          <span
            className="gain row"
            style={{ gap: 6 }}
            title={`Catalyst quality: every ${item.catalyst.scope.replace(/ Modifiers$/, "")} modifier is ${item.catalyst.pct}% stronger than its raw roll`}
          >
            <SlotPill slot="quality" />+{item.catalyst.pct}% {item.catalyst.scope}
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
      <div className={`mod-grid ${grade || points ? "mod-grid--graded" : ""}`}>
        {item.implicits.length > 0 && (
          <ul className="mod-list">
            {item.implicits.map((m, i) => (
              <ModLine
                // biome-ignore lint/suspicious/noArrayIndexKey: mod lists are static per paste and may repeat text
                key={`i${i}-${m.lines[0]?.template}`}
                m={m}
                kind="implicit"
                grade={grade}
                points={points}
                weigh={weigh}
                index={i}
              />
            ))}
          </ul>
        )}
        {item.modifiers.length > 0 && (
          <ul className="mod-list">
            {item.modifiers.map(
              (m, i) =>
                // Skipped rather than filtered out: the grade points at lines by index.
                isModifier(m) && (
                  <ModLine
                    // biome-ignore lint/suspicious/noArrayIndexKey: mod lists are static per paste and may repeat text
                    key={`m${i}-${m.lines[0]?.template}`}
                    m={m}
                    kind="explicit"
                    grade={grade}
                    points={points}
                    weigh={weigh}
                    index={i}
                    onTag={onTag}
                  />
                ),
            )}
          </ul>
        )}
        {build && points ? (
          <SumRow score={points.score} build={build.name} />
        ) : (
          grade && <ScoreRow grade={grade} />
        )}
      </div>
      {item.warnings.length > 0 && (
        <div className="warn" style={{ fontSize: 12 }}>
          {item.warnings.join(" ")}
        </div>
      )}
      <div>
        <div className="row" style={{ gap: 4 }}>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => setRaw((r) => !r)}
          >
            {raw ? "Hide raw text" : "Raw text"}
          </button>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={copy}
            title="Copy the item text as pasted — for Path of Building or a trade message"
          >
            <IconCopy /> Copy
          </button>
        </div>
        {raw && (
          <pre className="inset" style={{ fontSize: 11, whiteSpace: "pre-wrap", marginTop: 6 }}>
            {item.raw}
          </pre>
        )}
      </div>
    </div>
  );
}
