// The right-hand price toolbox, on every page: anchors, the page's materials, favorites. Folds away.
import { useMemo, useState } from "react";
import type { CurrencyName } from "@/domain/money";
import { ExchangeDrawer } from "@/features/exchange/ExchangeDrawer";
import { SETTING_KEYS, setSetting, useLeague, useSetting } from "@/features/settings/settings.repo";
import { IconX } from "@/ui/icons";
import { CurrencyIcon } from "@/ui/primitives";
import { relativeTime } from "@/ui/time";
import { ConversionTable, type ToolboxDisplay } from "./ConversionTable";
import { FAVORITES, toolboxSections } from "./conversion";
import { useLatestSnapshot, useSnapshot } from "./snapshot.repo";
import { useCurrentToolboxPage } from "./toolboxPage";

const DEFAULT_DISPLAY: ToolboxDisplay = {
  names: true,
  size: 11.5,
  quantityAll: false,
  quantityRows: false,
  planQuantity: true,
};
const NAME_SIZES = { min: 9, max: 14, step: 0.5 };
/** Folded until opened: on a batch the variant's own materials come first. */
const DEFAULT_FOLDED = [FAVORITES];

/**
 * Mixed currencies are hard to weigh in your head: a base in chaos, bones in
 * exalts, results in divines. This lists the anchors, whatever the page adds
 * (a batch: its variant, one-offs and the craft's other variants, at the
 * batch's craft-time rates), then the user's favorites, each priced in all
 * three. Open or folded, it stays as it was left on each page: wanted while
 * crafting, not on the summary. A page it was never opened or closed on
 * follows the single setting from before it was kept per page.
 */
export function PriceToolbox({ page }: { page: string }) {
  const everywhere = useSetting<boolean>(SETTING_KEYS.priceToolbox, false);
  const byPage = useSetting<Record<string, boolean>>(SETTING_KEYS.toolboxOpen, {});
  const open = byPage[page] ?? everywhere;
  const setOpen = (v: boolean) =>
    void setSetting(SETTING_KEYS.toolboxOpen, { ...byPage, [page]: v });
  if (!open) {
    return (
      <button
        type="button"
        className="toolbox-tab"
        onClick={() => setOpen(true)}
        title="Material prices in ex, c and div side by side"
        aria-label="Prices"
        aria-expanded={false}
      >
        <CurrencyIcon currency="Divine Orb" size={18} title="" />
        <span>Prices</span>
      </button>
    );
  }
  return <OpenToolbox onClose={() => setOpen(false)} exchange={page !== "exchange"} />;
}

/** `exchange`: a row opens the exchange drawer (not on the exchange page, which is the tool). */
function OpenToolbox({ onClose, exchange }: { onClose: () => void; exchange: boolean }) {
  const [buying, setBuying] = useState<CurrencyName>();
  const page = useCurrentToolboxPage();
  const selected = useLeague();
  const pinned = useSnapshot(page?.snapshotId);
  const latest = useLatestSnapshot(page?.league ?? selected);
  const snapshot = pinned ?? latest;
  const favorites = useSetting<CurrencyName[]>(SETTING_KEYS.toolboxFavorites, []);
  const folded = useSetting<string[]>(SETTING_KEYS.toolboxFolded, DEFAULT_FOLDED);
  const display = sane(useSetting<ToolboxDisplay>(SETTING_KEYS.toolboxDisplay, DEFAULT_DISPLAY));
  const sections = useMemo(
    () => toolboxSections(page?.sections ?? [], favorites),
    [page, favorites],
  );
  const ownSections = sections.length > 2;

  const favorite = (c: CurrencyName, keep: boolean) =>
    void setSetting(
      SETTING_KEYS.toolboxFavorites,
      keep ? [...favorites.filter((f) => f !== c), c] : favorites.filter((f) => f !== c),
    );
  const fold = (title: string) =>
    void setSetting(
      SETTING_KEYS.toolboxFolded,
      folded.includes(title) ? folded.filter((t) => t !== title) : [...folded, title],
    );

  return (
    <aside className={`toolbox panel ${display.names ? "" : "toolbox--icons"}`}>
      <div className="row row--between mb">
        <h2 className="heading heading--lg">Prices</h2>
        <button
          type="button"
          className="btn btn--ghost btn--sm btn--icon"
          onClick={onClose}
          title="Fold the price toolbox away"
          aria-label="Close prices"
        >
          <IconX />
        </button>
      </div>
      <ConversionTable
        sections={sections}
        rates={snapshot?.rates}
        display={display}
        planned={page?.quantities}
        favorites={favorites}
        onFavorite={favorite}
        // Alone on a page, the favorites are the list: nothing to fold.
        folded={ownSections ? folded : undefined}
        onFold={fold}
        onBuy={exchange ? setBuying : undefined}
      />
      <div className="kbd-hint mt">
        {snapshot
          ? `${pinned ? "Craft-time" : "Newest"} prices · ${relativeTime(snapshot.takenAt)}`
          : "No prices yet"}
      </div>
      <DisplaySettings display={display} />
      {buying && <ExchangeDrawer item={buying} onClose={() => setBuying(undefined)} />}
    </aside>
  );
}

/**
 * A settings row can arrive from a backup, or from before a field existed:
 * keep its size within the control's range and the quantity boxes off
 * unless on. A converter flag from before the boxes is dropped here.
 */
function sane(d: ToolboxDisplay): ToolboxDisplay {
  const size = Number.isFinite(d.size) ? d.size : DEFAULT_DISPLAY.size;
  return {
    names: d.names !== false,
    size: Math.min(NAME_SIZES.max, Math.max(NAME_SIZES.min, size)),
    quantityAll: d.quantityAll === true,
    quantityRows: d.quantityRows === true,
    planQuantity: d.planQuantity !== false,
  };
}

/** The toolbox's own settings, one click down: quantity boxes, names shown and how big. */
function DisplaySettings({ display }: { display: ToolboxDisplay }) {
  const [open, setOpen] = useState(false);
  const save = (next: Partial<ToolboxDisplay>) =>
    void setSetting(SETTING_KEYS.toolboxDisplay, { ...display, ...next });
  const resize = (delta: number) =>
    save({
      size: Math.min(NAME_SIZES.max, Math.max(NAME_SIZES.min, display.size + delta)),
    });
  return (
    <div className="toolbox__display">
      <button
        type="button"
        className="btn btn--ghost btn--sm"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
      >
        Display
      </button>
      {open && (
        <span className="row row--wrap" style={{ gap: 10 }}>
          <Check
            checked={display.quantityAll}
            onChange={(quantityAll) => save({ quantityAll })}
            title="A ×n box over the icons: every row priced for that many"
          >
            Quantity
          </Check>
          <Check
            checked={display.quantityRows}
            onChange={(quantityRows) => save({ quantityRows })}
            title="A ×n box on each row, to price one material for that many"
          >
            Per row
          </Check>
          {display.quantityRows && (
            <Check
              checked={display.planQuantity}
              onChange={(planQuantity) => save({ planQuantity })}
              title="Rows start at the variant's planned quantity, where the page has a plan; otherwise at the box above, or one"
            >
              From plan
            </Check>
          )}
          <Check checked={display.names} onChange={(names) => save({ names })}>
            Names
          </Check>
          {display.names && (
            <span className="row" style={{ gap: 2 }}>
              <button
                type="button"
                className="btn btn--ghost btn--sm btn--icon"
                title="Smaller names"
                aria-label="Smaller names"
                disabled={display.size <= NAME_SIZES.min}
                onClick={() => resize(-NAME_SIZES.step)}
              >
                −
              </button>
              <span className="subtle" style={{ minWidth: 34, textAlign: "center" }}>
                {display.size}px
              </span>
              <button
                type="button"
                className="btn btn--ghost btn--sm btn--icon"
                title="Larger names"
                aria-label="Larger names"
                disabled={display.size >= NAME_SIZES.max}
                onClick={() => resize(NAME_SIZES.step)}
              >
                +
              </button>
            </span>
          )}
        </span>
      )}
    </div>
  );
}

function Check({
  checked,
  onChange,
  title,
  children,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  title?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="row" style={{ gap: 4 }} title={title}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {children}
    </label>
  );
}
