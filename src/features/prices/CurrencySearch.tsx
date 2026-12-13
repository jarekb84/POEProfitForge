// Add-by-search over the whole currency catalogue: a variant's plan, a one-off on one item.
import type { RefObject } from "react";
import { type CurrencyName, type Rates, rateOf } from "@/domain/money";
import { knowledge } from "@/knowledge";
import { useKnowledge } from "@/knowledge/ready";
import { Autocomplete } from "@/ui/autocomplete";
import { CurrencyIcon } from "@/ui/primitives";

/**
 * Type a few letters, pick a material. Never the control for something used
 * every time — those are pre-scoped by the variant; this finds the rest.
 * `first` stands in for an empty query (what this batch already used);
 * `rates`, when given, marks what has no price to freeze at.
 */
export function CurrencySearch({
  onPick,
  exclude = [],
  first = [],
  rates,
  placeholder = "Add material…",
  autoFocus,
  width = 220,
  inputRef,
}: {
  onPick: (c: CurrencyName) => void;
  exclude?: CurrencyName[];
  first?: CurrencyName[];
  rates?: Rates;
  placeholder?: string;
  autoFocus?: boolean;
  width?: number;
  inputRef?: RefObject<HTMLInputElement | null>;
}) {
  const ready = useKnowledge();
  const suggest = (q: string): CurrencyName[] => {
    if (!q.trim() && first.length > 0) return first;
    return ready ? knowledge.searchCurrency(q, 10).map((c) => c.name) : [];
  };
  return (
    <Autocomplete<CurrencyName>
      size="sm"
      placeholder={ready ? placeholder : "Loading…"}
      width={width}
      autoFocus={autoFocus}
      inputRef={inputRef}
      suggest={(q) =>
        suggest(q)
          .filter((c) => !exclude.includes(c))
          .map((c) => ({
            key: c,
            value: c,
            label: (
              <>
                <CurrencyIcon currency={c} size={18} /> {c}
                {rates && rateOf(rates, c) === undefined && <span className="dim">no price</span>}
              </>
            ),
          }))
      }
      onPick={onPick}
    />
  );
}
