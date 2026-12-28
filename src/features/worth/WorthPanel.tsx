// What modifiers are worth to a build: its weights, corrected by hand with other sites' and the market's evidence beside them.
import { useState } from "react";
import { href } from "@/app/router";
import type { Item } from "@/domain/batch";
import type { Craft } from "@/domain/craft";
import { looksLikeSiteData, parseSiteData } from "@/domain/site-data";
import { isWeighted } from "@/features/pricing/points";
import type { WeightedBuild } from "@/features/pricing/score";
import { IconX } from "@/ui/icons";
import { usePagePaste } from "@/ui/paste";
import { Panel } from "@/ui/primitives";
import { relativeTime } from "@/ui/time";
import { useGuarded, useToast } from "@/ui/toast";
import { TogetherRows } from "./TogetherRows";
import { FocusPicker } from "./UsePicker";
import { useWorthRows } from "./useWorthRows";
import { WorthTable } from "./WorthTable";
import { removePremium, saveSiteData, setBuildFocus } from "./worth.repo";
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
  const toast = useToast();
  const guarded = useGuarded();
  const { rows, asks, sales } = useWorthRows(craft, build, items);
  const [all, setAll] = useState(false);
  const listed = rows.filter(isListed);
  // What only the other sites know of, unless this build has no use for it.
  const more = rows.filter((r) => !isListed(r) && r.useful);

  const take = (text: string) =>
    guarded(async () => {
      const data = parseSiteData(text);
      if ("problem" in data) return toast.error(data.problem);
      await saveSiteData(craft.id, build.id, data);
      toast.notify(
        "usage" in data
          ? `${data.usage.mods.length} modifiers from poe.ninja, for ${build.name}.`
          : `${data.premium.mods.length} modifiers from meetthemarket.gg: see its column. It changes no score.`,
      );
    });
  usePagePaste(looksLikeSiteData, (text) => void take(text));

  return (
    <div className="stack">
      <div className="row row--between row--wrap">
        <span className="row row--wrap" style={{ gap: 14 }}>
          <span className="row" style={{ gap: 6 }}>
            <span className="subtle">{build.name} uses</span>
            <FocusPicker
              focus={build.focus}
              onChange={(f) => void setBuildFocus(craft.id, build.id, f)}
            />
          </span>
          {build.usage && (
            <span className="lrow__meta">
              poe.ninja {build.usage.title}
              {build.usage.characters !== undefined &&
                `, ${build.usage.characters.toLocaleString()} characters`}{" "}
              · {relativeTime(build.usage.at)}
            </span>
          )}
          {!craft.premium?.length && (
            <span className="lrow__meta">
              Nothing from meetthemarket.gg yet: <a href={href({ view: "settings" })}>its button</a>{" "}
              copies a page’s counts, Paste site data adds them here
            </span>
          )}
          {craft.premium?.map((p) => (
            <span key={p.url} className="lrow__meta row" style={{ gap: 2 }}>
              {p.title || "meetthemarket.gg"} · {relativeTime(p.at)}
              <button
                type="button"
                className="btn btn--ghost btn--sm btn--icon"
                title="Leave this page's counts out"
                onClick={() => void removePremium(craft.id, p.url)}
              >
                <IconX />
              </button>
            </span>
          ))}
        </span>
        <button
          type="button"
          className="btn btn--sm"
          title="What the Profit Forge buttons on poe.ninja and meetthemarket.gg copied (Settings, Scripts). Ctrl+V anywhere here does the same."
          onClick={async () => {
            let text: string;
            try {
              text = await navigator.clipboard.readText();
            } catch {
              return toast.notify("The browser keeps the clipboard to itself: press Ctrl+V.");
            }
            if (looksLikeSiteData(text)) return void take(text);
            toast.error(
              "Nothing from poe.ninja or meetthemarket.gg on the clipboard. Their buttons come from Settings, Scripts.",
            );
          }}
        >
          Paste site data
        </button>
      </div>
      <WorthTable craftId={craft.id} build={build} rows={all ? [...listed, ...more] : listed} />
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
