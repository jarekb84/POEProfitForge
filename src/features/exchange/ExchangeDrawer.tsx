// The exchange tool opened from a toolbox row: a wide panel over the page's right side, so the page stays in view.
import { useEffect } from "react";
import { href } from "@/app/router";
import type { CurrencyName } from "@/domain/money";
import { useLeague } from "@/features/settings/settings.repo";
import { IconX } from "@/ui/icons";
import { ExchangeTool } from "./ExchangeTool";

/**
 * Mid-craft, out of something: buy it without leaving the batch or the
 * variant. Not a modal: the page beside it stays readable and live, and
 * × or Esc puts it away. The full page has the same tool with more room.
 */
export function ExchangeDrawer({ item, onClose }: { item: CurrencyName; onClose: () => void }) {
  const league = useLeague();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  if (!league) return null;
  return (
    <aside className="xdrawer panel" aria-label="Currency exchange">
      <div className="row row--between mb">
        <h2 className="heading heading--lg">Exchange</h2>
        <span className="row" style={{ gap: 6 }}>
          <a className="btn btn--ghost btn--sm" href={href({ view: "exchange" })} onClick={onClose}>
            Full page
          </a>
          <button
            type="button"
            className="btn btn--ghost btn--sm btn--icon"
            onClick={onClose}
            title="Close (Esc)"
            aria-label="Close the exchange"
          >
            <IconX />
          </button>
        </span>
      </div>
      <ExchangeTool league={league} pick={item} />
    </aside>
  );
}
