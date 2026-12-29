// The crafting stage's rows on one set of columns, sized once for the batch's plan; the rows fold to two lines when they don't fit.
import { type CSSProperties, type ReactNode, useMemo, useRef } from "react";
import type { Variant } from "@/domain/craft";
import { useWidth } from "@/ui/useWidth";
import { materialSlots } from "./materialSlots";

/** One slot and its gap; the "+" and the air between the plan's kinds. As in materials.css. */
const SLOT = 28;
const REST = 30;
/** Everything beside the materials, with a name's least width. As in craft.css. */
const OTHERS = 658;

/**
 * Every row lays itself out alike, so grade, score, each material and the
 * cost sit at the same spot all the way down. Measured here, once for the
 * list: a row neither measures nor decides anything.
 */
export function CraftColumns({
  variant,
  ends,
  children,
}: {
  variant: Variant;
  /** What the last column holds: "Projected", or "Sold". */
  ends: string;
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const width = useWidth(box);
  const slots = useMemo(() => materialSlots(variant, []).length, [variant]);
  const line = (n: number) => n * SLOT + REST;
  const room = width > 0 ? width - OTHERS : Infinity;
  // On one line if there's room, else on two in their column, else on their own line under the figures.
  const folded = room < line(slots) && room < line(Math.max(4, Math.ceil(slots / 2)));
  const bar = folded ? 0 : Math.min(room, line(slots));
  return (
    <div
      ref={box}
      className={`craft-rows ${folded ? "craft-rows--folded" : ""}`}
      style={{ "--mat-bar": `${bar}px` } as CSSProperties}
    >
      <div className="craft-head label">
        <span className="craft-head__name">Item</span>
        <span
          className="craft-grade"
          title="By the wish list: what each modifier is, how well it rolled, and what goes together"
        >
          Grade
        </span>
        <span className="craft-score" title="The sum of its weights: what the trade search goes by">
          Score
        </span>
        {!folded && <span className="craft-head__mats">Materials</span>}
        <span
          className="craft-head__cost"
          title="What the base cost, what went into it, and under them the two together"
        >
          Cost
        </span>
        <span className="craft-end">{ends}</span>
      </div>
      {children}
    </div>
  );
}
