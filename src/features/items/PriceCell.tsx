// What a base cost, typed on its row.
import { useEffect, useRef, useState } from "react";
import type { Item } from "@/domain/batch";
import { EXALTED, type FrozenMoney, formatDivine, type Money } from "@/domain/money";
import type { PriceSnapshot } from "@/domain/snapshot";
import { asPaidReadings } from "@/features/prices/readings";
import { useSnapshot } from "@/features/prices/snapshot.repo";
import { MoneyInput, MoneyText } from "@/ui/money";
import { useGuarded, useToast } from "@/ui/toast";
import { setBasePrice } from "./item.repo";
import { listedMoney } from "./listing";

/** Inline purchase price: type, Enter. Frozen against the current snapshot on commit. */
export function PriceCell({
  item,
  snapshot,
  autoFocus,
  onFocused,
}: {
  item: Item;
  snapshot: PriceSnapshot | undefined;
  autoFocus: boolean;
  onFocused: () => void;
}) {
  const toast = useToast();
  const guarded = useGuarded();
  // Nothing frozen yet but a buyout on the paste: offer it, ready to commit on Enter.
  const listed = item.basePrice ? undefined : listedMoney(item.base);
  const [draft, setDraft] = useState<Money>(
    item.basePrice ?? listed ?? { amount: 0, currency: EXALTED },
  );
  const [dirty, setDirty] = useState(listed !== undefined);
  // Enter commits and then blurs; the ref stops the blur from committing again.
  const dirtyRef = useRef(listed !== undefined);
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    // The row may mount (via the live query) before the parent knows which
    // item to focus, so focus imperatively rather than relying on autoFocus.
    if (autoFocus) {
      inputRef.current?.focus();
      onFocused();
    }
  }, [autoFocus, onFocused]);

  const commit = async () => {
    if (!dirtyRef.current) return;
    dirtyRef.current = false;
    setDirty(false);
    if (!snapshot) {
      toast.error("No price snapshot — set rates first.");
      return;
    }
    await guarded(() => setBasePrice(item.id, draft, snapshot));
  };

  return (
    <span
      className="row"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) commit();
      }}
    >
      {item.basePrice && !dirty && <PaidEquivalent paid={item.basePrice} />}
      <MoneyInput
        size="sm"
        value={draft}
        inputRef={inputRef}
        placeholder="paid"
        onChange={(m) => {
          setDraft(m);
          dirtyRef.current = true;
          setDirty(true);
        }}
        onSubmit={() => {
          commit();
          (document.activeElement as HTMLElement | null)?.blur();
        }}
      />
    </span>
  );
}

/**
 * "= 10 ex" beside a price paid in chaos: the same amount in the
 * denomination the app would pick, at the rates of the moment it was paid.
 * Nothing when that is the currency it was paid in (it would only echo it).
 */
function PaidEquivalent({ paid }: { paid: FrozenMoney }) {
  const snap = useSnapshot(paid.snapshotId);
  if (!snap || formatDivine(paid.divine, snap.rates).currency === paid.currency) return null;
  return (
    <span className="dim" style={{ fontSize: 11 }}>
      ={" "}
      <MoneyText
        divine={paid.divine}
        rates={snap.rates}
        title={asPaidReadings(paid, snap.rates, new Date(snap.takenAt).toLocaleString())}
      />
    </span>
  );
}
