// An item in full, as the game's tooltip lays it out: every modifier (ModLine.tsx) between its properties and its sums. Names and pills are ItemView.tsx.
import { type ReactNode, useState } from "react";
import type { Craft } from "@/domain/craft";
import type { GradeResult } from "@/domain/grade";
import { isModifier, type ParsedItem } from "@/domain/item-text/types";
import { MustHaveChips, type MustHaves } from "@/features/pricing/panels/MustHaveChips";
import { pointsOf } from "@/features/pricing/points";
import type { WeightedBuild } from "@/features/pricing/score";
import type { ModValues } from "@/features/worth/useModValues";
import { shortStat } from "@/knowledge/trade-describe";
import { IconCopy } from "@/ui/icons";
import { SlotPill } from "@/ui/primitives";
import { useToast } from "@/ui/toast";
import { EmptyCells, matchFor, TotalRow } from "./ModCells";
import { type Columns, Heads, ModLine, type TagModifier } from "./ModLine";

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
  values,
  must,
  strip,
  onTag,
}: {
  item: ParsedItem;
  grade?: GradeResult;
  /** Show what each line is worth to this build. */
  build?: WeightedBuild;
  /** With `build`: its weights can be changed from the lines. */
  craft?: Craft;
  /** With `build`: what else is known of each line's worth. */
  values?: ModValues;
  /** With `build`: what a listing must have to compete with it. */
  must?: MustHaves;
  /** Over the columns: whose weights they show. */
  strip?: ReactNode;
  /** When given, an unlisted line can be filed on the wish list from here. */
  onTag?: TagModifier;
}) {
  const points = build && pointsOf(item, build);
  const weigh = build && craft && { craft, build };
  const columns: Columns = { grade, points, weigh, values: build && values, must };
  const market = columns.values?.market !== undefined;
  const guessed = item.modifiers.reduce(
    (n, m, i) => n + (columns.values?.estimate(m, matchFor(grade, "explicit", i)) ?? 0),
    0,
  );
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
      {strip}
      <div
        className="mod-grid"
        style={{
          gridTemplateColumns: `max-content max-content minmax(0, 1fr) repeat(${(grade ? 2 : 0) + (points ? 1 : 0) + (market ? 1 : 0) + (must ? 1 : 0) || 1}, max-content)`,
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
                isModifier(m, item) && (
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
                {market && <span />}
                <MustHaveChips of={must} needs={[n]} />
              </li>
            ))}
          </ul>
        )}
        {(grade || points) && (
          <TotalRow
            grade={grade}
            sum={points?.score}
            guessed={guessed}
            after={(market ? 1 : 0) + (must ? 1 : 0)}
          />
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
