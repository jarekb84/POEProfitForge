// "Craft next": the variants worth another batch now, best per hour first, and the best one whose stock is still selling.
import { useMemo } from "react";
import { href } from "@/app/router";
import type { Item } from "@/domain/batch";
import { labelFor } from "@/features/summary/grouping";
import type { Names } from "@/features/summary/SummaryPage";
import { useBatchReturns, useVerdicts } from "./useReturns";
import { VERDICT_BASIS, VerdictMark, VerdictReason } from "./VerdictView";

/** Lines shown; the rest are in the Returns view. */
const SHOWN = 3;

/** `items` are one league's. Absent while no variant is ready or selling. */
export function CraftNext({ items, names }: { items: Item[]; names: Names }) {
  const verdicts = useVerdicts(useBatchReturns(items, names.batches));
  const { list, more } = useMemo(() => {
    const live = [...verdicts]
      .filter(([id]) => {
        const variant = names.variants.get(id);
        const craft = variant && names.crafts.get(variant.craftId);
        return craft && !craft.archived && !variant.archived;
      })
      .sort(([, a], [, b]) => (b.recent?.perHour ?? 0) - (a.recent?.perHour ?? 0));
    const ready = live.filter(([, v]) => v.state === "ready");
    const selling = live.filter(([, v]) => v.state === "selling");
    // The best craft still selling keeps a line: that it isn't time yet is an answer too.
    const list = [...ready.slice(0, selling.length > 0 ? SHOWN - 1 : SHOWN), ...selling];
    return { list: list.slice(0, SHOWN), more: ready.length + selling.length - SHOWN };
  }, [verdicts, names]);
  if (list.length === 0) return null;
  return (
    <div className="craftnext">
      <span
        className="label"
        title={`Worth another batch now, most profit per hour first. ${VERDICT_BASIS}.`}
      >
        Craft next
      </span>
      {list.map(([id, v]) => (
        <a
          key={id}
          className="craftnext__item"
          href={href({
            view: "craft",
            craftId: names.variants.get(id)?.craftId ?? "",
            tab: "variants",
            focus: id,
          })}
        >
          <VerdictMark verdict={v} />
          <span className="craftnext__name">
            {labelFor("variant", id, names.crafts, names.variants, names.batches)}
          </span>
          <VerdictReason verdict={v} />
        </a>
      ))}
      <a className="craftnext__more" href={href({ view: "summary", tab: "returns" })}>
        {more > 0 ? `${more} more in Returns` : "Returns"}
      </a>
    </div>
  );
}
