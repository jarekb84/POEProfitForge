// "Worth a second look": the summary's report of sales far quicker or slower than their craft's usual, and stale stock.
import { useMemo, useState } from "react";
import type { Item } from "@/domain/entities";
import { SETTING_KEYS, setSetting, useSetting } from "@/features/settings/settings.repo";
import { IconChevron } from "@/ui/icons";
import { Panel, Tabs } from "@/ui/primitives";
import { ItemTable } from "./ItemTable";
import { useSaleSpeed } from "./SpeedHint";
import { MIN_SALES } from "./saleSpeed";

type Kind = "quick" | "slow";

/**
 * A reflection on pricing, not on profit. Quick sales may have been priced
 * too low, or carried a combination worth more than it was priced for; slow
 * ones, and stock waiting as long, were priced above the market. Folded to
 * one line of counts until opened; the fold is remembered. Absent when
 * nothing stands out. `items` is one league's, as the rest of the summary.
 */
export function ReviewPanel({ items }: { items: Item[] }) {
  const flags = useSaleSpeed();
  const open = useSetting<boolean>(SETTING_KEYS.summaryReview, false);
  const [tab, setTab] = useState<Kind>("quick");
  const lists = useMemo(() => {
    const by = (kind: Kind) => items.filter((it) => flags.get(it.id)?.kind === kind);
    const days = (it: Item) => flags.get(it.id)?.days ?? 0;
    const overUsual = (it: Item) => {
      const f = flags.get(it.id);
      return f?.usual ? f.days / f.usual : 0;
    };
    return {
      quick: by("quick").sort((a, b) => days(a) - days(b)),
      slow: by("slow").sort((a, b) => overUsual(b) - overUsual(a)),
    };
  }, [items, flags]);
  const { quick, slow } = lists;
  if (quick.length + slow.length === 0) return null;
  const shown = lists[tab].length > 0 ? tab : tab === "quick" ? "slow" : "quick";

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
        <span className="subtle">
          {quick.length} sold quickly · {slow.length} slow
        </span>
      }
    >
      {open && (
        <>
          <div className="row row--between row--wrap mb">
            <Tabs<Kind>
              value={shown}
              onChange={setTab}
              tabs={[
                { id: "quick", label: "Sold quickly", count: quick.length },
                { id: "slow", label: "Slow to sell", count: slow.length },
              ]}
            />
            <span className="subtle" style={{ fontSize: 12 }}>
              {shown === "quick"
                ? "Priced too low, or a combination worth more than it was priced for?"
                : "Priced above where the market is? The ones still waiting may want a reprice."}
            </span>
          </div>
          <ItemTable items={lists[shown]} />
          <div className="kbd-hint mt">
            Each craft against its own usual time to sell, the median once it has {MIN_SALES} sales:
            quick is a quarter of it or less, slow three times or more. Before that, quick is within
            the hour.
          </div>
        </>
      )}
    </Panel>
  );
}
