// Finished items nobody put a price on: they can't be on the shelf, so they are named over it, each with the cells to price it.
import { useState } from "react";
import { href } from "@/app/router";
import type { Batch, Item } from "@/domain/batch";
import { ExpectedPriceField } from "@/features/items/ExpectedPriceField";
import { ItemTitle } from "@/features/items/ItemView";

/** Shown at once: a batch fresh off the bench is priced on its own page, not here. */
const SHOWN = 4;

/** `items`: the unpriced ones. Nothing when there are none. */
export function Unpriced({ items, batches }: { items: Item[]; batches: Batch[] }) {
  // Enter moves on to the next one without a price.
  const [next, setNext] = useState<string>();
  if (items.length === 0) return null;
  const more = new Map<string, number>();
  for (const i of items.slice(SHOWN)) more.set(i.batchId, (more.get(i.batchId) ?? 0) + 1);
  return (
    <div className="unpriced">
      <div>
        <strong>
          {items.length} finished item{items.length === 1 ? "" : "s"} without a price
        </strong>{" "}
        <span className="subtle">type one and press Enter</span>
      </div>
      <div className="unpriced__items">
        {items.slice(0, SHOWN).map((item, i) => (
          <div key={item.id} className="unpriced__item">
            <ItemTitle item={item.result ?? item.base} />
            <ExpectedPriceField
              item={item}
              autoFocus={item.id === next}
              onFocused={() => setNext(undefined)}
              onDone={() => setNext(items[i + 1]?.id)}
            />
          </div>
        ))}
      </div>
      {more.size > 0 && (
        <div className="subtle">
          {[...more].map(([id, n], i) => (
            <span key={id}>
              {i > 0 && ", "}
              {n} more in{" "}
              <a href={href({ view: "batch", batchId: id })}>
                Batch #{batches.find((b) => b.id === id)?.number ?? "?"}
              </a>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
