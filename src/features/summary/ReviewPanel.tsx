// "Worth a second look": prices that look like the wrong currency, sales far quicker or slower than their craft's usual, stale stock; the last day first.
import { type ReactNode, useState } from "react";
import type { Item } from "@/domain/batch";
import { kept } from "@/domain/kept";
import { priceSlips } from "@/features/items/priceCheck";
import { Empty, Panel, Tabs } from "@/ui/primitives";
import { ItemTable } from "./ItemTable";
import { REVIEW_KINDS, type ReviewKind, reviewLists } from "./reviewLists";
import { useSaleSpeed } from "./SpeedHint";
import { happenedWithin, MIN_SALES, type SpeedFlag } from "./saleSpeed";

const TAB: Record<ReviewKind, string> = {
  priced: "Priced low?",
  quick: "Sold quickly",
  slow: "Slow to sell",
  stale: "Stale",
};
const QUESTION: Record<ReviewKind, string> = {
  priced:
    "In chaos or exalts, where items graded like it go for several divines: the same number in divines meant?",
  quick: "Priced too low, or a combination worth more than it was priced for?",
  slow: "Priced above where the market was?",
  stale: "Still for sale, and the small daily cuts aren't reaching the market: worth a bigger one?",
};
/** Each league's own: the summary hands one league's items, so one name serves. */
const oneLeague = () => "";

/** The hour is an input so what counts as lately moves on while the app stays open. */
const reviewOf = kept((items: Item[], speed: Map<string, SpeedFlag>, _hour: number) =>
  reviewLists(items, speed, priceSlips(items, oneLeague)),
);
const thisHour = () => Math.floor(Date.now() / 3_600_000);

/** What came up in the last 12 hours, of every kind: the count on the view's tab. */
export function reviewCount(items: Item[], speed: Map<string, SpeedFlag>): number {
  const lists = reviewOf(items, speed, thisHour());
  return REVIEW_KINDS.reduce(
    (n, k) => n + [...lists[k].at.values()].filter((at) => happenedWithin(at, 12)).length,
    0,
  );
}

/**
 * A reflection on pricing, not on profit. A price may look like chaos typed
 * for divines; quick sales may have been priced too low; slow ones were
 * priced above the market, and stale stock still is. It opens on the last
 * day and what is still true now; older ones are a click away. `items` is
 * one league's, as the rest of the summary.
 */
export function ReviewPanel({ items, controls }: { items: Item[]; controls?: ReactNode }) {
  const speed = useSaleSpeed();
  const [tab, setTab] = useState<ReviewKind>();
  const [older, setOlder] = useState(false);
  const lists = reviewOf(items, speed, thisHour());
  if (REVIEW_KINDS.every((k) => lists[k].all.length === 0))
    return (
      <Panel title="Worth a second look" right={controls}>
        <Empty title="Nothing stands out">
          Prices that look like the wrong currency, sales far quicker or slower than usual and stale
          stock show up here.
        </Empty>
      </Panel>
    );
  const preferred =
    REVIEW_KINDS.find((k) => lists[k].recent.length > 0) ??
    REVIEW_KINDS.find((k) => lists[k].all.length > 0);
  const shown = tab && lists[tab].all.length > 0 ? tab : (preferred ?? "quick");
  const list = lists[shown];
  const rows = older ? list.all : list.recent;
  const hidden = list.all.length - list.recent.length;

  return (
    <Panel title="Worth a second look" right={controls}>
      <div className="row row--between row--wrap mb">
        <Tabs<ReviewKind>
          value={shown}
          onChange={setTab}
          tabs={REVIEW_KINDS.map((k) => ({
            id: k,
            label: TAB[k],
            count: (older ? lists[k].all : lists[k].recent).length,
          }))}
        />
        <span className="subtle" style={{ fontSize: 12 }}>
          {QUESTION[shown]}
        </span>
      </div>
      {rows.length > 0 ? (
        <ItemTable items={rows} when={shown === "stale" ? undefined : (it) => list.at.get(it.id)} />
      ) : (
        <div className="subtle">Nothing in the last day.</div>
      )}
      {hidden > 0 && (
        <button
          type="button"
          className="btn btn--ghost btn--sm mt"
          onClick={() => setOlder(!older)}
        >
          {older ? "Only the last day" : `Show ${hidden} older`}
        </button>
      )}
      <div className="kbd-hint mt">
        Priced low: an asking price or sale in chaos or exalts, at a quarter or less of what three
        or more of the craft's items graded within 15% of it go for (their middle at several
        divines), and the same number in divines would sit among theirs. An asking price stays
        listed until it changes. Speed: each craft against its own usual time to sell, the median
        once it has {MIN_SALES} sales: quick is a quarter of it or less, slow three times or more.
        Before that, quick is within the hour. Stale is unsold after three times the usual, never
        under a day and never over three days.
      </div>
    </Panel>
  );
}
