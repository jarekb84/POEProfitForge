// The right-hand price toolbox, on every page: anchors, the page's materials, favorites. Folds away.
import { useMemo, useState } from "react";
import type { CurrencyName } from "@/domain/money";
import { SETTING_KEYS, setSetting, useLeague, useSetting } from "@/features/settings/settings.repo";
import { IconX } from "@/ui/icons";
import { CurrencyIcon } from "@/ui/primitives";
import { relativeTime } from "@/ui/time";
import { ConversionTable, type NameDisplay } from "./ConversionTable";
import { FAVORITES, toolboxSections } from "./conversion";
import { useLatestSnapshot, useSnapshot } from "./snapshot.repo";
import { useCurrentToolboxPage } from "./toolboxPage";

const DEFAULT_DISPLAY: NameDisplay = { names: true, size: 11.5 };
const NAME_SIZES = { min: 9, max: 14, step: 0.5 };
/** Folded until opened: on a batch the variant's own materials come first. */
const DEFAULT_FOLDED = [FAVORITES];

/**
 * Mixed currencies are hard to weigh in your head: a base in chaos, bones in
 * exalts, results in divines. This lists the anchors, whatever the page adds
 * (a batch: its variant, one-offs and the craft's other variants, at the
 * batch's craft-time rates), then the user's favorites, each priced in all
 * three. Open or folded, it stays as it was left, on every page.
 */
export function PriceToolbox() {
  const open = useSetting<boolean>(SETTING_KEYS.priceToolbox, false);
  const setOpen = (v: boolean) => void setSetting(SETTING_KEYS.priceToolbox, v);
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
  return <OpenToolbox onClose={() => setOpen(false)} />;
}

function OpenToolbox({ onClose }: { onClose: () => void }) {
  const page = useCurrentToolboxPage();
  const selected = useLeague();
  const pinned = useSnapshot(page?.snapshotId);
  const latest = useLatestSnapshot(page?.league ?? selected);
  const snapshot = pinned ?? latest;
  const favorites = useSetting<CurrencyName[]>(SETTING_KEYS.toolboxFavorites, []);
  const folded = useSetting<string[]>(SETTING_KEYS.toolboxFolded, DEFAULT_FOLDED);
  const display = sane(useSetting<NameDisplay>(SETTING_KEYS.toolboxDisplay, DEFAULT_DISPLAY));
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
        favorites={favorites}
        onFavorite={favorite}
        // Alone on a page, the favorites are the list: nothing to fold.
        folded={ownSections ? folded : undefined}
        onFold={fold}
      />
      <div className="kbd-hint mt">
        {snapshot
          ? `${pinned ? "Craft-time" : "Newest"} prices · ${relativeTime(snapshot.takenAt)}`
          : "No prices yet"}
      </div>
      <DisplaySettings display={display} />
    </aside>
  );
}

/** A settings row can arrive from a backup: keep its size within the control's range. */
function sane(d: NameDisplay): NameDisplay {
  const size = Number.isFinite(d.size) ? d.size : DEFAULT_DISPLAY.size;
  return {
    names: d.names !== false,
    size: Math.min(NAME_SIZES.max, Math.max(NAME_SIZES.min, size)),
  };
}

/** The toolbox's own settings, one click down: names shown or not, and how big. */
function DisplaySettings({ display }: { display: NameDisplay }) {
  const [open, setOpen] = useState(false);
  const save = (next: Partial<NameDisplay>) =>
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
        <span className="row" style={{ gap: 10 }}>
          <label className="row" style={{ gap: 4 }}>
            <input
              type="checkbox"
              checked={display.names}
              onChange={(e) => save({ names: e.target.checked })}
            />
            Names
          </label>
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
