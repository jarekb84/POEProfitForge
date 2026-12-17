// Every listed material's price in exalts, chaos and divines side by side, for one or for ×n.
import { type CSSProperties, Fragment, useState } from "react";
import { type CurrencyName, type Rates, rateOf } from "@/domain/money";
import { HoverTip } from "@/ui/HoverTip";
import { IconChevron, IconExchange, IconPlus, IconX } from "@/ui/icons";
import { CurrencyIcon } from "@/ui/primitives";
import { CurrencySearch } from "./CurrencySearch";
import { COLUMNS, type ConversionSection, FAVORITES } from "./conversion";
import { PriceCells, PriceHeads } from "./PriceColumns";
import { QuantityBox } from "./QuantityBox";

/** How the toolbox reads: the icon is the main cue, the name its fallback. */
export interface ToolboxDisplay {
  names: boolean;
  /** Font size in px. */
  size: number;
  /** A ×n box over the icons: every row priced for that many. */
  quantityAll: boolean;
  /** A ×n box on each row, starting at the one above; a row's own number overrides it. */
  quantityRows: boolean;
  /** With row boxes, a row starts at the page's planned quantity where it has one. */
  planQuantity: boolean;
}

/**
 * One row per material, one column per currency: the same price read three
 * ways, so a rib listed in chaos and a rune listed in exalts compare at a
 * glance. The cell in the denomination the rest of the app would state it
 * in is lit. With quantities on, a row prices ×n: its own number, else the
 * plan's (if rows start there), else the one over the icons, else one.
 * Quantities are scratch work: kept while the app is open, never stored.
 * Hovering an icon names it at once; the favorites section takes additions
 * at its foot.
 */
export function ConversionTable({
  sections,
  rates,
  display,
  planned,
  favorites,
  onFavorite,
  folded,
  onFold,
  onBuy,
}: {
  sections: ConversionSection[];
  rates: Rates | undefined;
  display: ToolboxDisplay;
  /** The page's planned quantity per material. */
  planned: Map<CurrencyName, number> | undefined;
  favorites: CurrencyName[];
  onFavorite: (currency: CurrencyName, keep: boolean) => void;
  /** Section titles folded away; absent when nothing folds (a page with no sections of its own). */
  folded: string[] | undefined;
  onFold: (title: string) => void;
  /** A row clicked: buy that material on the exchange (absent where that isn't offered). */
  onBuy?: (currency: CurrencyName) => void;
}) {
  const [all, setAll] = useState<number>();
  const [own, setOwn] = useState<ReadonlyMap<CurrencyName, number>>(new Map());
  const everyRow = (display.quantityAll ? all : undefined) ?? 1;
  const inherited = (c: CurrencyName) =>
    (display.quantityRows && display.planQuantity ? planned?.get(c) : undefined) ?? everyRow;
  const quantity = (c: CurrencyName) =>
    (display.quantityRows ? own.get(c) : undefined) ?? inherited(c);
  const setRow = (c: CurrencyName, n: number | undefined) =>
    setOwn((m) => {
      const next = new Map(m);
      if (n === undefined) next.delete(c);
      else next.set(c, n);
      return next;
    });
  const span = COLUMNS.length + 1;
  return (
    <table
      className="table table--compact conv"
      style={{ "--conv-name-size": `${display.size}px` } as CSSProperties}
    >
      <thead>
        <tr>
          <th>
            {display.quantityAll && (
              <QuantityBox
                value={everyRow}
                own={everyRow !== 1}
                label="Quantity for every row"
                title="Every row priced for this many; empty or Esc for one"
                onChange={setAll}
              />
            )}
          </th>
          <PriceHeads />
        </tr>
      </thead>
      <tbody>
        {sections.map((s) => {
          const foldable = folded !== undefined && s.title !== "Currency";
          const isFolded = foldable && folded.includes(s.title);
          const isFavorites = s.title === FAVORITES;
          return (
            <Fragment key={s.title}>
              <tr className="conv__section">
                <td colSpan={span}>
                  {foldable ? (
                    <button
                      type="button"
                      className={`conv__fold ${isFolded ? "" : "conv__fold--open"}`}
                      onClick={() => onFold(s.title)}
                      aria-expanded={!isFolded}
                    >
                      <IconChevron /> {s.title}
                      {isFolded && <span className="dim"> · {s.currencies.length}</span>}
                    </button>
                  ) : (
                    s.title
                  )}
                </td>
              </tr>
              {!isFolded &&
                s.currencies.map((c) => (
                  <tr
                    key={c}
                    className={`conv__row ${onBuy ? "conv__row--buy" : ""}`}
                    onClick={(e) => {
                      // Its own controls (quantity, favorite) keep their clicks.
                      if (!(e.target as Element).closest("button, input, a")) onBuy?.(c);
                    }}
                  >
                    <td>
                      <div className="conv__name">
                        <HoverTip label={c} className="conv__icon">
                          <CurrencyIcon currency={c} size={18} title="" />
                        </HoverTip>
                        {display.quantityRows && (
                          <QuantityBox
                            value={quantity(c)}
                            own={own.has(c)}
                            label={`Quantity of ${c}`}
                            title={`This row priced for this many; empty or Esc goes back to ×${inherited(c)}`}
                            onChange={(n) => setRow(c, n)}
                          />
                        )}
                        {display.names && <span className="conv__label">{c}</span>}
                        {onBuy && (
                          <button
                            type="button"
                            className="btn btn--ghost btn--sm btn--icon conv__act conv__act--buy"
                            title="Buy on the exchange: which currency, what ratio"
                            aria-label={`Buy ${c} on the exchange`}
                            onClick={() => onBuy(c)}
                          >
                            <IconExchange />
                          </button>
                        )}
                        <FavoriteToggle
                          currency={c}
                          inFavorites={isFavorites}
                          isFavorite={favorites.includes(c)}
                          onFavorite={onFavorite}
                        />
                      </div>
                    </td>
                    <PriceCells divine={worth(rates, c, quantity(c))} rates={rates} lit />
                  </tr>
                ))}
              {isFavorites && !isFolded && (
                <tr className="conv__add">
                  <td colSpan={span}>
                    <CurrencySearch
                      exclude={favorites}
                      rates={rates}
                      placeholder="Add a favorite…"
                      width={200}
                      onPick={(c) => onFavorite(c, true)}
                    />
                  </td>
                </tr>
              )}
            </Fragment>
          );
        })}
      </tbody>
    </table>
  );
}

/** What `qty` of `currency` is worth in divines; undefined without a rate. */
function worth(rates: Rates | undefined, currency: CurrencyName, qty: number) {
  const r = rates ? rateOf(rates, currency) : undefined;
  return r === undefined ? undefined : r * qty;
}

/** On hover: × takes a favorite out; + puts any other material in. */
function FavoriteToggle({
  currency,
  inFavorites,
  isFavorite,
  onFavorite,
}: {
  currency: CurrencyName;
  inFavorites: boolean;
  isFavorite: boolean;
  onFavorite: (currency: CurrencyName, keep: boolean) => void;
}) {
  if (inFavorites) {
    return (
      <button
        type="button"
        className="btn btn--ghost btn--sm btn--icon conv__act"
        title="Remove from favorites"
        aria-label={`Remove ${currency} from favorites`}
        onClick={() => onFavorite(currency, false)}
      >
        <IconX />
      </button>
    );
  }
  if (isFavorite) return null;
  return (
    <button
      type="button"
      className="btn btn--ghost btn--sm btn--icon conv__act"
      title="Add to favorites"
      aria-label={`Add ${currency} to favorites`}
      onClick={() => onFavorite(currency, true)}
    >
      <IconPlus />
    </button>
  );
}
