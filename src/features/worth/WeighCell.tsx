// A modifier's points on an item, and the weight behind them a click away: set where a missing one is noticed.
import { useRef, useState } from "react";
import { href } from "@/app/router";
import type { Craft } from "@/domain/craft";
import type { ParsedModifier } from "@/domain/item-text/types";
import { modifierLines } from "@/features/pricing/itemStats";
import type { ModPoints } from "@/features/pricing/points";
import { partsText, roundPoints, type WeightedBuild } from "@/features/pricing/score";
import { NumberField } from "@/ui/inputs";
import { useClickOutside } from "@/ui/useClickOutside";
import { type Evidence, isSure } from "./evidence";
import { useWorthRows } from "./useWorthRows";
import { setOwnWeight } from "./worth.repo";

export function WeighCell({
  craft,
  build,
  mod,
  worth,
  estimate,
}: {
  craft: Craft;
  build: WeightedBuild;
  mod: ParsedModifier;
  worth: ModPoints;
  /** Points its grade suggests, where no weight says. */
  estimate?: number;
}) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLSpanElement>(null);
  useClickOutside(wrap, open, () => setOpen(false));
  const { points, parts } = worth;
  return (
    <span
      ref={wrap}
      className="weigh r"
      onKeyDown={(e) => {
        if (e.key === "Escape" || e.key === "Enter") setOpen(false);
      }}
    >
      <button
        type="button"
        className={`weigh__btn num ${points > 0 ? "gain" : points < 0 ? "loss" : "dim"}`}
        title={`${partsText(parts) || (estimate ? `No weight covers it: about ${estimate} going by its grade, not counted in the score` : "Not one of the build's weights")}\nClick to weigh it`}
        aria-label={`Weigh ${mod.lines.map((l) => l.text).join(" / ")}`}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        {estimate ? `≈${estimate}` : points}
      </button>
      {open && <Weigh craft={craft} build={build} mod={mod} worth={worth} />}
    </span>
  );
}

/** One line per stat: a line the link counts in a site total ("total Elemental Resistance") is weighed as that total. */
function Weigh({
  craft,
  build,
  mod,
  worth: { parts },
}: Omit<Parameters<typeof WeighCell>[0], "estimate">) {
  const { asks, sales, rows } = useWorthRows(craft, build, NO_ITEMS);
  const lines =
    parts.length > 0
      ? parts.map(({ ref, value }) => ({ ref, value }))
      : modifierLines(mod).map(({ ref, value }) => ({ ref, value }));
  return (
    <span className="weigh__pop popover">
      {lines.length === 0 && <span className="dim">The trade data doesn’t know this one.</span>}
      {lines.map(({ ref, value }, i) => {
        const row = rows.find((r) => r.ref === ref);
        const weight = row?.weight ?? 0;
        return (
          <span key={ref} className="weigh__line">
            <span className="subtle">{ref}</span>
            <span className="row" style={{ gap: 6 }}>
              <NumberField
                value={weight || undefined}
                placeholder="0"
                width={64}
                autoFocus={i === 0}
                title="Points for each 1 of it, on every item and listing of this build. Empty goes back to the link's."
                onCommit={(v) => void setOwnWeight(craft.id, build.id, ref, v)}
              />
              <span className="dim">
                × {value} = {roundPoints(weight * value)}
              </span>
            </span>
            <Says of={asks?.([ref])} who="Listings with it ask" />
            <Says of={sales?.([ref])} who="Yours sold for" />
          </span>
        );
      })}
      <a
        className="subtle"
        href={href({ view: "craft", craftId: craft.id, tab: "modifiers" })}
        title="Every weight of this build, with pairs and what other sites say"
      >
        All weights
      </a>
    </span>
  );
}

const NO_ITEMS: [] = [];

function Says({ of, who }: { of: Evidence | undefined; who: string }) {
  if (!of) return null;
  return (
    <span
      className={isSure(of) ? "subtle" : "dim"}
      title={`${of.count} with it, ${of.without} without`}
    >
      {who} {of.times.toFixed(2)}× their score{isSure(of) ? "" : ": could be chance"}
    </span>
  );
}
