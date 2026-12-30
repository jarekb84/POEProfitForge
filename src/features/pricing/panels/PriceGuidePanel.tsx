// Under an item's price: the searches it was checked with, what else is for sale, and the saved searches it would show up in.
import type { Item } from "@/domain/batch";
import type { ParsedItem } from "@/domain/item-text/types";
import { currentExpected } from "@/features/items/expected";
import { LeagueLink } from "@/features/league/LeagueLink";
import { MoneyAsPaid } from "@/ui/money";
import { relativeTime } from "@/ui/time";
import type { SearchRow } from "../searches";
import type { ItemPricing } from "../useItemPricing";
import { Competition } from "./Competition";
import { SearchTable } from "./SearchTable";

/** Saved searches named before the rest are only counted. */
const SEARCHES = 3;

export function PriceGuidePanel({
  item,
  pricing,
  own,
  arrived,
  onPeek,
}: {
  item: Item;
  pricing: ItemPricing;
  /** The user's own items for sale. */
  own: readonly ParsedItem[];
  /** Opened to be priced: the competition shows at once. */
  arrived: boolean;
  onPeek: (row: SearchRow | undefined) => void;
}) {
  const { guide, shown } = pricing;
  const searches = guide?.searches ?? [];
  return (
    <>
      <SearchTable item={item} pricing={pricing} onPeek={onPeek} />
      {shown && (
        <Competition
          key={shown.build.id}
          guide={shown}
          own={own}
          ask={currentExpected(item)?.price.divine}
          startOpen={arrived}
        />
      )}
      {searches.length > 0 && (
        <div className="for-sale">
          <span
            className="label"
            title="Your saved searches this item would show up in, dearest first"
          >
            In your searches
          </span>
          {searches.slice(0, SEARCHES).map(({ tier, sure }) => (
            <span key={tier.id} className="row" style={{ gap: 5 }}>
              <LeagueLink
                url={tier.tradeUrl ?? ""}
                title={sure ? tier.name : `${tier.name}: asks for something the app can't check`}
              >
                {tier.name}
                {!sure && "?"}
              </LeagueLink>
              {tier.observed && (
                <span className="lrow__meta">
                  <MoneyAsPaid money={tier.observed.price} /> · {relativeTime(tier.observed.at)}
                </span>
              )}
            </span>
          ))}
          {searches.length > SEARCHES && (
            <span
              className="dim"
              title={searches
                .slice(SEARCHES)
                .map((s) => s.tier.name)
                .join("\n")}
            >
              +{searches.length - SEARCHES} more
            </span>
          )}
        </div>
      )}
    </>
  );
}
