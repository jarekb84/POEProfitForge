// Every listed material's unit price in exalts, chaos and divines side by side, plus a converter.
import { type CSSProperties, Fragment, useState } from "react";
import { CHAOS, type CurrencyName, EXALTED, type Money, type Rates, rateOf } from "@/domain/money";
import { HoverTip } from "@/ui/HoverTip";
import { IconChevron, IconPlus, IconX } from "@/ui/icons";
import { MoneyInput } from "@/ui/money";
import { CurrencyIcon } from "@/ui/primitives";
import { CurrencySearch } from "./CurrencySearch";
import { COLUMNS, type ConversionSection, FAVORITES } from "./conversion";
import { PriceCells, PriceHeads } from "./PriceColumns";

/** How the toolbox reads: the icon is the main cue, the name its fallback. */
export interface ToolboxDisplay {
  names: boolean;
  /** Font size in px. */
  size: number;
  /** The first row converts any amount typed into it. Off unless asked for. */
  converter: boolean;
}

/**
 * One row per material, one column per currency: the same price read three
 * ways, so a rib listed in chaos and a rune listed in exalts compare at a
 * glance. The cell in the denomination the rest of the app would state it
 * in is lit. With the converter on, the first row converts any amount
 * typed into it. Hovering an
 * icon names it at once; the favorites section takes additions at its foot.
 */
export function ConversionTable({
  sections,
  rates,
  display,
  favorites,
  onFavorite,
  folded,
  onFold,
}: {
  sections: ConversionSection[];
  rates: Rates | undefined;
  display: ToolboxDisplay;
  favorites: CurrencyName[];
  onFavorite: (currency: CurrencyName, keep: boolean) => void;
  /** Section titles folded away; absent when nothing folds (a page with no sections of its own). */
  folded: string[] | undefined;
  onFold: (title: string) => void;
}) {
  const [typed, setTyped] = useState<Money>({ amount: 0, currency: CHAOS });
  const typedRate = rates ? rateOf(rates, typed.currency) : undefined;
  const typedDivine =
    typed.amount > 0 && typedRate !== undefined ? typed.amount * typedRate : undefined;
  const span = COLUMNS.length + 1;
  return (
    <table
      className="table table--compact conv"
      style={{ "--conv-name-size": `${display.size}px` } as CSSProperties}
    >
      <thead>
        <tr>
          <th />
          <PriceHeads />
        </tr>
      </thead>
      <tbody>
        {display.converter && (
          <tr className="conv__typed">
            <td>
              <MoneyInput
                size="sm"
                value={typed}
                onChange={setTyped}
                placeholder="convert"
                choices={[CHAOS, EXALTED, ...COLUMNS.filter((c) => c !== CHAOS && c !== EXALTED)]}
              />
            </td>
            <PriceCells divine={typedDivine} rates={rates} lit />
          </tr>
        )}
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
                  <tr key={c} className="conv__row">
                    <td>
                      <div className="conv__name">
                        <HoverTip label={c} className="conv__icon">
                          <CurrencyIcon currency={c} size={18} title="" />
                        </HoverTip>
                        {display.names && <span className="conv__label">{c}</span>}
                        <FavoriteToggle
                          currency={c}
                          inFavorites={isFavorites}
                          isFavorite={favorites.includes(c)}
                          onFavorite={onFavorite}
                        />
                      </div>
                    </td>
                    <PriceCells divine={rates ? rateOf(rates, c) : undefined} rates={rates} lit />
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
