// What modifiers are worth to a build: its weights, corrected by hand with other sites' and the market's evidence beside them.
import { useState } from "react";
import { href } from "@/app/router";
import type { Item } from "@/domain/batch";
import type { Craft } from "@/domain/craft";
import { isWeighted } from "@/features/pricing/points";
import type { WeightedBuild } from "@/features/pricing/score";
import { Panel } from "@/ui/primitives";
import { FitLine } from "./FitLine";
import { SiteEvidence } from "./SiteEvidence";
import { TogetherRows } from "./TogetherRows";
import { FocusPicker } from "./UsePicker";
import { useWorthRows } from "./useWorthRows";
import { WorthTable } from "./WorthTable";
import { setBuildFocus, setOwnWeights } from "./worth.repo";
import { isListed } from "./worthRows";

export function WorthPanel({
  craft,
  items,
  focus,
}: {
  craft: Craft;
  items: Item[];
  /** The build to open on. */
  focus?: string;
}) {
  const weighted = (craft.builds ?? []).filter(isWeighted);
  const [picked, setPicked] = useState(focus);
  const build = weighted.find((b) => b.id === picked) ?? weighted[0];
  return (
    <Panel
      flourish
      title="What modifiers are worth"
      right={
        weighted.length > 1 && (
          <span className="row" style={{ gap: 2 }}>
            {weighted.map((b) => (
              <button
                key={b.id}
                type="button"
                className={`btn btn--sm ${b === build ? "" : "btn--ghost"}`}
                aria-pressed={b === build}
                onClick={() => setPicked(b.id)}
              >
                {b.name}
              </button>
            ))}
          </span>
        )
      }
    >
      {build ? (
        <Worth key={build.id} craft={craft} build={build} items={items} />
      ) : (
        <div className="subtle">
          Paste a weighted trade link under a build’s{" "}
          <a href={href({ view: "craft", craftId: craft.id, tab: "builds" })}>Weights</a>, and its
          modifiers are listed here to correct.
        </div>
      )}
    </Panel>
  );
}

function Worth({ craft, build, items }: { craft: Craft; build: WeightedBuild; items: Item[] }) {
  const { rows, asks, sales, fit, hints } = useWorthRows(craft, build, items);
  const [all, setAll] = useState(false);
  const listed = rows.filter(isListed);
  // What only the other sites know of, unless this build has no use for it.
  const more = rows.filter((r) => !isListed(r) && r.useful);

  return (
    <div className="stack">
      <span className="row" style={{ gap: 6 }}>
        <span className="subtle">{build.name} uses</span>
        <FocusPicker
          focus={build.focus}
          onChange={(f) => void setBuildFocus(craft.id, build.id, f)}
        />
      </span>
      <SiteEvidence craft={craft} build={build} />
      <FitLine
        fit={fit}
        paired={(build.worth?.together.length ?? 0) > 0}
        onTake={(weights) => void setOwnWeights(craft.id, build.id, weights)}
      />
      <WorthTable
        craftId={craft.id}
        build={build}
        rows={all ? [...listed, ...more] : listed}
        hints={hints}
      />
      {more.length > 0 && (
        <span>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            aria-expanded={all}
            onClick={() => setAll((a) => !a)}
          >
            {all ? "Only those with a weight" : `${more.length} more seen elsewhere, no weight yet`}
          </button>
        </span>
      )}
      <TogetherRows
        craftId={craft.id}
        build={build}
        rows={listed.filter((r) => r.weight !== 0)}
        asks={asks}
        sales={sales}
      />
    </div>
  );
}
