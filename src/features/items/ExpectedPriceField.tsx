// "Projected": what an item should sell for (its asking price), typed where the item opens; each change kept as a reprice.
import { type FocusEvent, useState } from "react";
import type { ExpectedPrice, Item } from "@/domain/entities";
import { DIVINE, type Money } from "@/domain/money";
import { useAllBatches } from "@/features/batches/batch.repo";
import { useLatestSnapshot } from "@/features/prices/snapshot.repo";
import { MoneyInput } from "@/ui/money";
import { shortDate } from "@/ui/time";
import { useGuarded } from "@/ui/toast";
import { currentExpected } from "./expected";
import { setExpectedPrice } from "./item.repo";

/**
 * The asking price, typed and left: it commits on Enter, when focus leaves
 * the field, or when the currency changes. Each change after the first is a
 * reprice, kept with its date (a quick fix of the last one replaces it);
 * emptying the field takes the latest back. Frozen against the newest
 * snapshot of the item's league, like a sale, so it compares with the sale
 * in divines. The hover lists the history.
 */
export function ExpectedPriceField({ item }: { item: Item }) {
  const current = currentExpected(item);
  // A new entry, or one taken back, starts the field over from it.
  return <Field key={current?.at ?? "none"} item={item} current={current} />;
}

function Field({ item, current }: { item: Item; current: ExpectedPrice | undefined }) {
  const league = useAllBatches()?.find((b) => b.id === item.batchId)?.league;
  const snapshot = useLatestSnapshot(league);
  const guarded = useGuarded();
  const [draft, setDraft] = useState<Money>(
    current ? { amount: current.price.amount, currency: current.price.currency } : blank,
  );

  const commit = (m: Money) => {
    if (!snapshot) return;
    const same =
      current && m.amount === current.price.amount && m.currency === current.price.currency;
    if (same || (m.amount <= 0 && !current)) return;
    void guarded(() => setExpectedPrice(item.id, m.amount > 0 ? m : undefined, snapshot));
  };
  const leave = (e: FocusEvent<HTMLSpanElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) commit(draft);
  };

  const history = item.expected ?? [];
  const title = [
    "What you think it will sell for: the asking price. Enter or leave the field to keep it; empty it to take the latest back.",
    ...history.map(
      (h, i) =>
        `${i === 0 ? "Asked" : "Then"} ${h.price.amount} ${h.price.currency}, ${shortDate(h.at)}`,
    ),
  ].join("\n");

  return (
    <span className="row expect" style={{ gap: 6 }} title={title} onBlur={leave}>
      <span className="label">Projected</span>
      <MoneyInput
        size="sm"
        value={draft}
        onChange={(m) => {
          setDraft(m);
          if (m.currency !== draft.currency && m.amount > 0) commit(m);
        }}
        onSubmit={() => commit(draft)}
        placeholder="—"
      />
      {history.length > 1 && (
        <span className="dim" title={title}>
          repriced {history.length - 1}×
        </span>
      )}
    </span>
  );
}

const blank: Money = { amount: 0, currency: DIVINE };
