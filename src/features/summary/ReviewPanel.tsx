// "Worth a second look": sales far quicker or slower than their craft's usual and stale stock, what just happened first.
import { useMemo, useState } from "react";
import type { Item } from "@/domain/entities";
import { SETTING_KEYS, setSetting, useSetting } from "@/features/settings/settings.repo";
import { IconChevron } from "@/ui/icons";
import { Panel, Tabs } from "@/ui/primitives";
import { relativeTime } from "@/ui/time";
import { ItemTable } from "./ItemTable";
import { SPEED_ICON, useSaleSpeed } from "./SpeedHint";
import { MIN_SALES, RECENT_HOURS, recencyOf, type SpeedFlag, type SpeedKind } from "./saleSpeed";

const KINDS: SpeedKind[] = ["quick", "slow", "stale"];
const TAB: Record<SpeedKind, string> = {
  quick: "Sold quickly",
  slow: "Slow to sell",
  stale: "Stale",
};
const MARK: Record<SpeedKind, string> = { quick: "sold quickly", slow: "slow", stale: "stale" };
const QUESTION: Record<SpeedKind, string> = {
  quick: "Priced too low, or a combination worth more than it was priced for?",
  slow: "Priced above where the market was?",
  stale: "Still for sale, and the small daily cuts aren't reaching the market: worth a bigger one?",
};

interface KindList {
  /** Every flagged item: sales newest first, stale stock longest waiting first. */
  all: Item[];
  /** The ones from the last day: what the review opens on. Stale stock is all of it, always. */
  recent: Item[];
  /** When the newest one became worth a look. */
  latest?: string;
}

/**
 * A reflection on pricing, not on profit. Quick sales may have been priced
 * too low; slow ones were priced above the market, and stale stock still
 * is. Folded to one line until opened (the fold is remembered), where each
 * kind is a mark that lights up when something happened lately: gold
 * within twelve hours, amber within the hour. Open, it shows the last day;
 * older ones are a click away. Absent when nothing stands out. `items` is
 * one league's, as the rest of the summary.
 */
export function ReviewPanel({ items }: { items: Item[] }) {
  const flags = useSaleSpeed();
  const open = useSetting<boolean>(SETTING_KEYS.summaryReview, false);
  const [tab, setTab] = useState<SpeedKind>();
  const [older, setOlder] = useState(false);
  const lists = useMemo(() => listsOf(items, flags), [items, flags]);
  if (KINDS.every((k) => lists[k].all.length === 0)) return null;
  const preferred =
    KINDS.find((k) => lists[k].recent.length > 0) ?? KINDS.find((k) => lists[k].all.length > 0);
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
          onClick={() => void setSetting(SETTING_KEYS.summaryReview, !open)}
        >
          <IconChevron /> Worth a second look
        </button>
      }
      right={
        <span className="row review-marks">
          {KINDS.map((k) => (
            <ReviewMark key={k} kind={k} list={lists[k]} flags={flags} />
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
            <Tabs<SpeedKind>
              value={shown}
              onChange={setTab}
              tabs={KINDS.map((k) => ({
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
              when={shown === "stale" ? undefined : (it) => flags.get(it.id)?.at}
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
            Each craft against its own usual time to sell, the median once it has {MIN_SALES} sales:
            quick is a quarter of it or less, slow three times or more. Before that, quick is within
            the hour. Stale is unsold after three times the usual, never under a day and never over
            three days.
          </div>
        </>
      )}
    </Panel>
  );
}

function listsOf(items: Item[], flags: Map<string, SpeedFlag>): Record<SpeedKind, KindList> {
  const now = Date.now();
  const by: Record<SpeedKind, Array<[Item, SpeedFlag]>> = { quick: [], slow: [], stale: [] };
  for (const it of items) {
    const f = flags.get(it.id);
    if (f) by[f.kind].push([it, f]);
  }
  const out = {} as Record<SpeedKind, KindList>;
  for (const k of KINDS) {
    const pairs = by[k];
    const latest = pairs.reduce<string | undefined>(
      (m, [, f]) => (!m || f.at > m ? f.at : m),
      undefined,
    );
    if (k === "stale") pairs.sort((a, b) => b[1].days - a[1].days);
    else pairs.sort((a, b) => b[1].at.localeCompare(a[1].at));
    const all = pairs.map(([it]) => it);
    const recent =
      k === "stale" ? all : pairs.filter(([, f]) => recencyOf(f.at, now)).map(([it]) => it);
    out[k] = { all, recent, latest };
  }
  return out;
}

/**
 * One kind's mark on the folded line: its count from the last day (stale:
 * all of it), lit by how recent the newest is, and how long ago that was.
 * The hover breaks the count down by the last hour, twelve hours and day.
 */
function ReviewMark({
  kind,
  list,
  flags,
}: {
  kind: SpeedKind;
  list: KindList;
  flags: Map<string, SpeedFlag>;
}) {
  if (list.recent.length === 0 || !list.latest) return null;
  const now = Date.now();
  const recency = recencyOf(list.latest, now);
  const Icon = SPEED_ICON[kind];
  const within = RECENT_HOURS.map((h) => {
    const n = list.all.filter((it) => {
      const r = recencyOf(flags.get(it.id)?.at ?? "", now);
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
