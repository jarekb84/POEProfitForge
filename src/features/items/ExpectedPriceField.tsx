// "Projected": what an item should sell for (its asking price), typed where the item opens; each change kept as a reprice.
import { type FocusEvent, useEffect, useRef, useState } from "react";
import type { ExpectedPrice, Item, PriceBasis } from "@/domain/batch";
import { DIVINE, type Money, toDivine } from "@/domain/money";
import { useAllBatches } from "@/features/batches/batch.repo";
import { useLatestSnapshot } from "@/features/prices/snapshot.repo";
import { AmountCells, amountOf, type CellAmount, NO_AMOUNT } from "@/ui/AmountCells";
import { shortDate } from "@/ui/time";
import { useGuarded } from "@/ui/toast";
import { currentExpected } from "./expected";
import { setExpectedPrice } from "./item.repo";
import { usePriceCheck } from "./usePriceCheck";

/**
 * The asking price, typed and left: one small cell per currency (the orb
 * beside it says which), so moving between divines and chaos is a click or
 * a letter, never a picker. It commits on Enter, on Tab, or when focus
 * leaves the cells; Enter and Tab also hand over to `onDone` (the crafting
 * stage opens the next row), and so does leaving, when the price changed —
 * clicking in and out again leaves the row where it is. Each change after the first is a reprice,
 * kept with its date (a quick fix of the last one replaces it); emptying
 * the cells takes the latest back. Frozen against the newest snapshot of
 * the item's league, like a sale, so it compares with the sale in divines.
 * A price that looks like chaos typed for divines says so in a toast. The
 * hover lists the history.
 */
export function ExpectedPriceField({
  item,
  onDone,
  autoFocus = false,
  onFocused,
  suggested,
  basisOf,
}: {
  item: Item;
  /** Enter, Tab, or leaving a changed price: it is set, move on. Absent: Tab moves focus as usual. */
  onDone?: () => void;
  /** Put the cursor in the cells: the row was opened to be priced. */
  autoFocus?: boolean;
  /** The cursor is in: drop the request, so a later re-render doesn't take focus back. */
  onFocused?: () => void;
  /** Filled in while there is no price: Enter or Tab takes it, leaving doesn't. */
  suggested?: Money;
  /** Why this price: what was suggested when it was set. */
  basisOf?: (divine: number) => PriceBasis | undefined;
}) {
  const current = currentExpected(item);
  // A new entry, one taken back, or a new suggestion starts the field over from it.
  return (
    <Field
      key={current?.at ?? `none ${suggested?.amount} ${suggested?.currency}`}
      item={item}
      current={current}
      onDone={onDone}
      autoFocus={autoFocus}
      onFocused={onFocused}
      suggested={current ? undefined : suggested}
      basisOf={basisOf}
    />
  );
}

function Field({
  item,
  current,
  onDone,
  autoFocus,
  onFocused,
  suggested,
  basisOf,
}: {
  item: Item;
  current: ExpectedPrice | undefined;
  onDone?: () => void;
  autoFocus: boolean;
  onFocused?: () => void;
  suggested?: Money;
  basisOf?: (divine: number) => PriceBasis | undefined;
}) {
  const league = useAllBatches()?.find((b) => b.id === item.batchId)?.league;
  const snapshot = useLatestSnapshot(league);
  const guarded = useGuarded();
  const check = usePriceCheck();
  const start = current?.price ?? suggested;
  const [draft, setDraft] = useState<CellAmount>(
    start ? { text: String(start.amount), currency: start.currency } : NO_AMOUNT,
  );
  // A suggestion nobody touched is not a price until Enter or Tab says so.
  const [untouched, setUntouched] = useState(suggested !== undefined);

  // Enter or Tab handed over already: the blur that follows must not again.
  const handedOver = useRef(false);
  /** Keeps the draft; true when it changed anything. */
  const commit = (): boolean => {
    if (!snapshot) return false;
    const m = amountOf(draft);
    const same =
      current && m && m.amount === current.price.amount && m.currency === current.price.currency;
    if (same || (!m && !current)) return false;
    const basis = m && basisOf?.(toDivine(m, snapshot.rates));
    void guarded(() => setExpectedPrice(item.id, m, snapshot, basis));
    if (m) check(item, m, snapshot.rates);
    return true;
  };
  // The cells' own effect has focused by now (a child's effects run first).
  useEffect(() => {
    if (autoFocus) onFocused?.();
  }, [autoFocus, onFocused]);
  const leave = (e: FocusEvent<HTMLSpanElement>) => {
    if (e.currentTarget.contains(e.relatedTarget as Node | null) || handedOver.current) return;
    if (!untouched && commit()) onDone?.();
  };

  const history = item.expected ?? [];
  const title = [
    "What you think it will sell for: the asking price. Enter, Tab or leaving keeps it (and a batch moves to the next item); empty it to take the latest back.",
    ...history.map(
      (h, i) =>
        `${i === 0 ? "Asked" : "Then"} ${h.price.amount} ${h.price.currency}, ${shortDate(h.at)}`,
    ),
  ].join("\n");

  return (
    <span className="row expect" style={{ gap: 6 }} title={title} onBlur={leave}>
      <span className="label">Projected</span>
      <AmountCells
        value={draft}
        onChange={(d) => {
          handedOver.current = false;
          setUntouched(false);
          setDraft(d);
        }}
        onKeyDown={(e) => {
          const tab = e.key === "Tab" && !e.shiftKey && onDone;
          if (e.key !== "Enter" && !tab) return;
          e.preventDefault();
          commit();
          handedOver.current = true;
          onDone?.();
        }}
        focus={autoFocus ? (draft.currency ?? DIVINE) : undefined}
        icons
        width={46}
        attr="projected"
        title={(c) => `Projected, in ${c}`}
      />
      {history.length > 1 && (
        <span className="dim" title={title}>
          repriced {history.length - 1}×
        </span>
      )}
    </span>
  );
}
