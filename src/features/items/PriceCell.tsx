import { useEffect, useRef, useState } from "react";
import type { Item, PriceSnapshot } from "@/domain/entities";
import { EXALTED, type Money } from "@/domain/money";
import { MoneyInput, MoneyText } from "@/ui/money";
import { useToast } from "@/ui/toast";
import { setBasePrice } from "./item.repo";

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
  const [draft, setDraft] = useState<Money>(item.basePrice ?? { amount: 0, currency: EXALTED });
  const [dirty, setDirty] = useState(false);
  // Enter commits and then blurs; the ref stops the blur from committing again.
  const dirtyRef = useRef(false);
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
    try {
      await setBasePrice(item.id, draft, snapshot);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <span
      className="row"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) commit();
      }}
    >
      {item.basePrice && !dirty && (
        <span className="dim" style={{ fontSize: 11 }} title="Frozen divine value">
          = <MoneyText divine={item.basePrice.divine} />
        </span>
      )}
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
