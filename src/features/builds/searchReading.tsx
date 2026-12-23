// Reading a trade search: how many it lists and what it's priced at, as typed; shared by its row, its editor and a build's character count.
import type { CountReading, OutcomeTier } from "@/domain/craft";
import { DIVINE, freeze, type Money } from "@/domain/money";
import { useLatestSnapshot } from "@/features/prices/snapshot.repo";
import { useToast } from "@/ui/toast";

/** Columns of the searches table: a heading or an editor spans them all. */
export const TIER_COLUMNS = 6;

const COUNT = new Intl.NumberFormat();
export const NO_PRICE: Money = { amount: 0, currency: DIVINE };

/** "1,234" */
export function formatListings(l: CountReading): string {
  return COUNT.format(l.count);
}

/** A count as typed ("1,234"), stamped now; undefined when nothing was typed. */
export function countReading(text: string): CountReading | undefined {
  const digits = text.replace(/\D/g, "");
  return digits ? { count: Number(digits), at: new Date().toISOString() } : undefined;
}

/**
 * A check of the trade search as typed: how many listed, what it's priced
 * at. Either part may be empty and is then left as it was; the price freezes
 * against the latest snapshot and remembers the link (`url`) it was seen on.
 */
export function useReading(): (
  count: string,
  price: Money,
  url: string | undefined,
) => Partial<OutcomeTier> {
  const snapshot = useLatestSnapshot();
  const toast = useToast();
  return (count, price, url) => {
    const at = new Date().toISOString();
    const p: Partial<OutcomeTier> = {};
    const listings = countReading(count);
    if (listings) p.listings = listings;
    if (price.amount > 0) {
      if (snapshot) p.observed = { price: freeze(price, snapshot.rates, snapshot.id), at, url };
      else toast.error("No price snapshot — refresh prices first.");
    }
    return p;
  };
}

/** A count as typed: digits only, grouping allowed. Listings by default. */
export function CountInput({
  value,
  onChange,
  onEnter,
  placeholder = "listed",
  title = "How many listings the trade search shows",
}: {
  value: string;
  onChange: (v: string) => void;
  onEnter?: () => void;
  placeholder?: string;
  title?: string;
}) {
  return (
    <input
      className="input input--num input--sm"
      style={{ width: 70 }}
      inputMode="numeric"
      placeholder={placeholder}
      title={title}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter" && onEnter) {
          e.preventDefault();
          onEnter();
        }
      }}
    />
  );
}
