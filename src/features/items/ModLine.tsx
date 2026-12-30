// One modifier of an item in full, and the headings over its columns: the roll, the grade, what it is worth, what the search asks of it.
import type { Craft, ModifierClass } from "@/domain/craft";
import type { GradeResult } from "@/domain/grade";
import { type ParsedModifier, scaledValuesText } from "@/domain/item-text/types";
import { ClassMark, ClassPicker } from "@/features/grading/ClassPicker";
import { rollPosition } from "@/features/grading/grade";
import { MustHaveChips, type MustHaves } from "@/features/pricing/panels/MustHaveChips";
import { type ItemPoints, worthShowing } from "@/features/pricing/points";
import type { WeightedBuild } from "@/features/pricing/score";
import { PremiumMark } from "@/features/worth/PremiumMark";
import type { ModValues } from "@/features/worth/useModValues";
import { WeighCell } from "@/features/worth/WeighCell";
import { AffixTag } from "@/ui/primitives";
import { kindStyle, lineSlot } from "./ItemView";
import { CreditCells, matchFor, PointCell, RollCell } from "./ModCells";

/** What a line's tag control does: files the modifier on the craft's wish list with that class. */
export type TagModifier = (mod: ParsedModifier, cls: ModifierClass) => void;

/** What each line says beside its text, by column; a column without a source isn't there. */
export interface Columns {
  grade?: GradeResult;
  /** What the line is worth to a build, and the way to change that. */
  points?: ItemPoints;
  weigh?: { craft: Craft; build: WeightedBuild };
  /** What else is known of its worth: on dear items, and by its grade where no weight says. */
  values?: ModValues;
  /** What the search asks for. */
  must?: MustHaves;
}

export function ModLine({
  m,
  kind,
  columns: { grade, points, weigh, values, must },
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
  const estimate = values?.estimate(m, match);
  const market = values?.market?.(m);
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
          <WeighCell {...weigh} mod={m} worth={worth} estimate={estimate} />
        ) : (
          <PointCell points={worth} />
        ))}
      {values?.market && <span className="r num">{market && <PremiumMark of={market} />}</span>}
      {must && (needs ? <MustHaveChips of={must} needs={needs} /> : <span />)}
    </li>
  );
}

/** Which number is which, once there is more than the grade. */
export function Heads({
  columns: { grade, values, must },
  build,
}: {
  columns: Columns;
  build: string;
}) {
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
      <span
        className="r"
        title={`Points for ${build}: what the trade search adds up. ≈: no weight covers it, so a guess from its grade, which the score leaves out`}
      >
        Weight
      </span>
      {values?.market && (
        <span
          className="r"
          title="meetthemarket.gg: how many times as often it sits on dear items as its commonness explains. 1× is ordinary, 3× or more is what people pay up for. Every buyer's, not this build's; it changes no score."
        >
          MM
        </span>
      )}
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
