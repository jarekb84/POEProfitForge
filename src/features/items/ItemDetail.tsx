// An item in full, as the game's tooltip lays it out: every modifier with its roll and what it is worth. Names and pills are ItemView.tsx.
import { useState } from "react";
import type { Craft, ModifierClass } from "@/domain/craft";
import type { GradeResult } from "@/domain/grade";
import {
  isModifier,
  type ParsedItem,
  type ParsedModifier,
  scaledValuesText,
} from "@/domain/item-text/types";
import { ClassMark, ClassPicker } from "@/features/grading/ClassPicker";
import { rollPosition } from "@/features/grading/grade";
import { MustHaveChips, type MustHaves } from "@/features/pricing/MustHaveChips";
import { type ItemPoints, pointsOf, worthShowing } from "@/features/pricing/points";
import type { WeightedBuild } from "@/features/pricing/score";
import { WeighCell } from "@/features/worth/WeighCell";
import { shortStat } from "@/knowledge/trade-describe";
import { IconCopy } from "@/ui/icons";
import { AffixTag, SlotPill } from "@/ui/primitives";
import { useToast } from "@/ui/toast";
import { kindStyle, lineSlot } from "./ItemView";
import { CreditCells, EmptyCells, matchFor, PointCell, RollCell, TotalRow } from "./ModCells";

/** What a line's tag control does: files the modifier on the craft's wish list with that class. */
export type TagModifier = (mod: ParsedModifier, cls: ModifierClass) => void;

/** What each line says beside its text, by column; a column without a source isn't there. */
interface Columns {
  grade?: GradeResult;
  /** What the line is worth to a build, and the way to change that. */
  points?: ItemPoints;
  weigh?: { craft: Craft; build: WeightedBuild };
  /** What the search asks for. */
  must?: MustHaves;
}

function ModLine({
  m,
  kind,
  columns: { grade, points, weigh, must },
  index,
  onTag,
}: {
  m: ParsedModifier;
  kind: "implicit" | "explicit";
  columns: Columns;
  index: number;
  onTag?: TagModifier;
}) {
  const style = kindStyle(m);
  const match = matchFor(grade, kind, index);
  const worth = points && worthShowing(points, m);
  const needs = must?.on.get(m);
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
      {taggable ? (
        <UnlistedCells onTag={(cls) => onTag(m, cls)} />
      ) : (
        grade && <CreditCells match={match} />
      )}
      {points &&
        (worth && weigh ? (
          <WeighCell {...weigh} mod={m} worth={worth} />
        ) : (
          <PointCell points={worth} />
        ))}
      {must && (needs ? <MustHaveChips of={must} needs={needs} /> : <span />)}
    </li>
  );
}

/** Which number is which, once there is more than the grade. */
function Heads({ columns: { grade, must }, build }: { columns: Columns; build: string }) {
  return (
    <div className="mod-list__heads label">
      <span className="mod-list__wide" />
      {grade && (
        <>
          <span />
          <span className="r" title="What the wish list credits each with, by its class and tier">
            Grade
          </span>
        </>
      )}
      <span className="r" title={`Points for ${build}: what the trade search adds up`}>
        Weight
      </span>
      {must && (
        <span
          className="r"
          title="Only listings with the lit ones are compared with it, and the check asks for them. More of them means fewer rivals and a higher price: pick what buyers search for, not all it has."
        >
          Must have
        </span>
      )}
    </div>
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
 * modifier with its roll. Beside it, a column for each thing known about it:
 * the grade's class and credit, its points for a build, and what the search
 * for its competition asks of it (a click takes it in or out). Each column
 * closes with its sum. What changed between captures is the history's job
 * (CaptureHistory).
 */
export function ItemDetail({
  item,
  grade,
  build,
  craft,
  must,
  onTag,
}: {
  item: ParsedItem;
  grade?: GradeResult;
  /** Show what each line is worth to this build. */
  build?: WeightedBuild;
  /** With `build`: its weights can be changed from the lines. */
  craft?: Craft;
  /** With `build`: what a listing must have to compete with it. */
  must?: MustHaves;
  /** When given, an unlisted line can be filed on the wish list from here. */
  onTag?: TagModifier;
}) {
  const points = build && pointsOf(item, build);
  const columns: Columns = { grade, points, weigh: build && craft && { craft, build }, must };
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
      <div
        className="mod-grid"
        style={{
          gridTemplateColumns: `max-content max-content minmax(0, 1fr) repeat(${(grade ? 2 : 0) + (points ? 1 : 0) + (must ? 1 : 0) || 1}, max-content)`,
        }}
      >
        {points && <Heads columns={columns} build={build.name} />}
        {item.implicits.length > 0 && (
          <ul className="mod-list">
            {item.implicits.map((m, i) => (
              <ModLine
                // biome-ignore lint/suspicious/noArrayIndexKey: mod lists are static per paste and may repeat text
                key={`i${i}-${m.lines[0]?.template}`}
                m={m}
                kind="implicit"
                columns={columns}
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
                    columns={columns}
                    index={i}
                    onTag={onTag}
                  />
                ),
            )}
          </ul>
        )}
        {must && must.across.length > 0 && (
          <ul className="mod-list">
            {must.across.map((n) => (
              <li key={n.id}>
                <span />
                <span />
                <span className="subtle">
                  {shortStat(n.ref)}, {n.value} in all
                </span>
                {grade && <EmptyCells />}
                <span />
                <MustHaveChips of={must} needs={[n]} />
              </li>
            ))}
          </ul>
        )}
        {(grade || points) && <TotalRow grade={grade} sum={points?.score} must={!!must} />}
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
