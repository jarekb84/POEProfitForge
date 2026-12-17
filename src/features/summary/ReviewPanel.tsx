// "Worth a second look": prices that look like the wrong currency, sales far quicker or slower than their craft's usual, stale stock; what just happened first.
import { useMemo, useState } from "react";
import type { Item } from "@/domain/entities";
import { priceSlips } from "@/features/items/priceCheck";
import { IconChevron, IconTag } from "@/ui/icons";
import { Panel, Tabs } from "@/ui/primitives";
import { relativeTime } from "@/ui/time";
import { ItemTable } from "./ItemTable";
import { type KindList, REVIEW_KINDS, type ReviewKind, reviewLists } from "./reviewLists";
import { SPEED_ICON, useSaleSpeed } from "./SpeedHint";
import { MIN_SALES, RECENT_HOURS, recencyOf } from "./saleSpeed";

const TAB: Record<ReviewKind, string> = {
  priced: "Priced low?",
  quick: "Sold quickly",
  slow: "Slow to sell",
  stale: "Stale",
};
const MARK: Record<ReviewKind, string> = {
  priced: "priced low?",
  quick: "sold quickly",
  slow: "slow",
  stale: "stale",
};
const QUESTION: Record<ReviewKind, string> = {
  priced:
    "In chaos or exalts, where items graded like it go for several divines: the same number in divines meant?",
  quick: "Priced too low, or a combination worth more than it was priced for?",
  slow: "Priced above where the market was?",
  stale: "Still for sale, and the small daily cuts aren't reaching the market: worth a bigger one?",
};
const ICON = { ...SPEED_ICON, priced: IconTag };
/** Each league's own: the summary hands one league's items, so one name serves. */
const oneLeague = () => "";

/**
 * A reflection on pricing, not on profit. A price may look like chaos typed
 * for divines; quick sales may have been priced too low; slow ones were
 * priced above the market, and stale stock still is. Folded to one line on
 * every visit, where each kind is a mark that lights up when something
 * happened lately: gold within twelve hours, amber within the hour. Open,
 * it shows the last day and what is still true now; older ones are a click
 * away. Absent when nothing stands out. `items` is one league's, as the
 * rest of the summary.
 */
export function ReviewPanel({ items }: { items: Item[] }) {
  const speed = useSaleSpeed();
  // Folded on every visit: open last time is no reason to be open now.
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<ReviewKind>();
  const [older, setOlder] = useState(false);
  const lists = useMemo(
    () => reviewLists(items, speed, priceSlips(items, oneLeague)),
    [items, speed],
  );
  if (REVIEW_KINDS.every((k) => lists[k].all.length === 0)) return null;
  const preferred =
    REVIEW_KINDS.find((k) => lists[k].recent.length > 0) ??
    REVIEW_KINDS.find((k) => lists[k].all.length > 0);
  const shown = tab && lists[tab].all.length > 0 ? tab : (preferred ?? "quick");
  const list = lists[shown];
  const rows = older ? list.all : list.recent;
  const hidden = list.all.length - list.recent.length;

  return (
    <Panel
      title={
        <button
          type="button"
          className="panel-toggle"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <IconChevron /> Worth a second look
        </button>
      }
      right={
        <span className="row review-marks">
          {REVIEW_KINDS.map((k) => (
            <ReviewMark key={k} kind={k} list={lists[k]} />
          ))}
          <span className="subtle">
            {lists.quick.all.length} sold quickly · {lists.slow.all.length} slow in all
          </span>
        </span>
      }
    >
      {open && (
        <>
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
            <ItemTable
              items={rows}
              when={shown === "stale" ? undefined : (it) => list.at.get(it.id)}
            />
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
            Priced low: an asking price or sale in chaos or exalts, at a quarter or less of what
            three or more of the craft's items graded within 15% of it go for (their middle at
            several divines), and the same number in divines would sit among theirs. An asking price
            stays listed until it changes. Speed: each craft against its own usual time to sell, the
            median once it has {MIN_SALES} sales: quick is a quarter of it or less, slow three times
            or more. Before that, quick is within the hour. Stale is unsold after three times the
            usual, never under a day and never over three days.
          </div>
        </>
      )}
    </Panel>
  );
}

/**
 * One kind's mark on the folded line: its count of recent ones, lit by how
 * recent the newest is, and how long ago that was. The hover breaks the
 * count down by the last hour, twelve hours and day.
 */
function ReviewMark({ kind, list }: { kind: ReviewKind; list: KindList }) {
  if (list.recent.length === 0 || !list.latest) return null;
  const now = Date.now();
  const recency = recencyOf(list.latest, now);
  const Icon = ICON[kind];
  const within = RECENT_HOURS.map((h) => {
    const n = list.all.filter((it) => {
      const r = recencyOf(list.at.get(it.id) ?? "", now);
      return r !== undefined && r <= h;
    }).length;
    return `${h === 1 ? "last hour" : `${h} hours`} ${n}`;
  });
  return (
    <span
      className={`review-mark review-mark--${kind} ${recency ? `review-mark--${recency}h` : ""}`}
      title={`${TAB[kind]}: ${within.join(" · ")} · ${list.all.length} in all`}
    >
      <Icon width={13} height={13} />
      {list.recent.length} {MARK[kind]}
      <span className="review-mark__ago">{relativeTime(list.latest, now)}</span>
    </span>
  );
}
