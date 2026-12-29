// What poe.ninja and meetthemarket.gg said: a line each, with its own paste button, what is in and how old it is.
import { href } from "@/app/router";
import type { Craft } from "@/domain/craft";
import { looksLikeSiteData, parseSiteData } from "@/domain/site-data";
import type { WeightedBuild } from "@/features/pricing/score";
import { IconX } from "@/ui/icons";
import { usePagePaste } from "@/ui/paste";
import { relativeTime } from "@/ui/time";
import { useGuarded, useToast } from "@/ui/toast";
import { removePremium, saveSiteData } from "./worth.repo";

export function SiteEvidence({ craft, build }: { craft: Craft; build: WeightedBuild }) {
  const toast = useToast();
  const guarded = useGuarded();
  const { usage } = build;
  const pages = craft.premium ?? [];

  // Each copy says where it is from, so either button (and Ctrl+V) takes both.
  const take = (text: string) =>
    guarded(async () => {
      const data = parseSiteData(text);
      if ("problem" in data) return toast.error(data.problem);
      await saveSiteData(craft.id, build.id, data);
      toast.notify(
        "usage" in data
          ? `${data.usage.mods.length} modifiers from poe.ninja: see Worn by.`
          : `${data.premium.title || "A page"} from meetthemarket.gg, ${data.premium.mods.length} modifiers: see its column.`,
      );
    });
  usePagePaste(looksLikeSiteData, (text) => void take(text));

  const paste = async (site: string) => {
    let text: string;
    try {
      text = await navigator.clipboard.readText();
    } catch {
      return toast.notify("The browser keeps the clipboard to itself: press Ctrl+V.");
    }
    if (looksLikeSiteData(text)) return void take(text);
    toast.error(`Nothing from ${site} on the clipboard. Its button comes from Settings, Scripts.`);
  };
  const button = (site: string) => (
    <button
      type="button"
      className="btn btn--sm"
      title={`What the Profit Forge button on ${site} copied. Ctrl+V anywhere here does the same.`}
      onClick={() => void paste(site)}
    >
      Paste from {site}
    </button>
  );
  const none = (
    <>
      nothing yet: <a href={href({ view: "settings" })}>its button</a> copies a page
    </>
  );

  return (
    <div className="site-evidence">
      <span className="subtle">Worn by</span>
      <span className="lrow__meta">
        {usage ? (
          <>
            {usage.title}
            {usage.characters !== undefined &&
              ` of ${usage.characters.toLocaleString()} characters`}
            , {relativeTime(usage.at)}
          </>
        ) : (
          none
        )}
      </span>
      {button("poe.ninja")}
      <span
        className="subtle"
        title="Counts of every page here are added up. The same page pasted again replaces its older copy."
      >
        meetthemarket
      </span>
      <span className="row row--wrap lrow__meta" style={{ gap: 4 }}>
        {pages.length === 0 && none}
        {pages.map((p) => (
          <span key={p.url} className="site-evidence__page" title={`Copied ${relativeTime(p.at)}`}>
            {p.title || "A page"}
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
        {pages.length > 1 && "added together"}
      </span>
      {button("meetthemarket.gg")}
    </div>
  );
}
