// The right-hand toolbox, on every page: prices on one tab, when to reprice and the sales import on the other. Folds away.
import { RepricePane } from "@/features/repricing/RepricePane";
import { useRounds } from "@/features/repricing/useRounds";
import { SETTING_KEYS, setSetting, useLeague, useSetting } from "@/features/settings/settings.repo";
import { IconHourglass, IconX } from "@/ui/icons";
import { CurrencyIcon, Tabs } from "@/ui/primitives";
import { PricesPane, useToolboxDisplay } from "./PricesPane";

type Pane = "prices" | "reprice";

/**
 * Mixed currencies are hard to weigh in your head: a base in chaos, bones in
 * exalts, results in divines. The Prices tab lists them side by side. The
 * Reprice tab is for a glance from any page: is it time yet, and what sold
 * since. Open or folded, and on which tab, it stays as it was left on each
 * page: prices while crafting, the next round beside the summary. A page it
 * was never opened or closed on follows the single setting from before it
 * was kept per page.
 */
export function PriceToolbox({ page }: { page: string }) {
  const everywhere = useSetting<boolean>(SETTING_KEYS.priceToolbox, false);
  const openOn = useSetting<Record<string, boolean>>(SETTING_KEYS.toolboxOpen, {});
  const paneOn = useSetting<Record<string, Pane>>(SETTING_KEYS.toolboxPane, {});
  const due = useRounds(useLeague() ?? "").now?.cuts.length;
  const { names } = useToolboxDisplay();
  const open = openOn[page] ?? everywhere;
  const pane: Pane = paneOn[page] === "reprice" ? "reprice" : "prices";
  const setOpen = (v: boolean) =>
    void setSetting(SETTING_KEYS.toolboxOpen, { ...openOn, [page]: v });
  const show = (p: Pane) => void setSetting(SETTING_KEYS.toolboxPane, { ...paneOn, [page]: p });
  if (!open) {
    const tab = (p: Pane, label: string, title: string, icon: React.ReactNode) => (
      <button
        type="button"
        className="toolbox-tab"
        onClick={() => {
          show(p);
          setOpen(true);
        }}
        title={title}
        aria-label={label}
        aria-expanded={false}
      >
        {icon}
        <span>{label}</span>
      </button>
    );
    return (
      <div className="toolbox-tabs">
        {tab(
          "prices",
          "Prices",
          "Material prices in ex, c and div side by side",
          <CurrencyIcon currency="Divine Orb" size={18} title="" />,
        )}
        {tab(
          "reprice",
          "Reprice",
          due ? `${due} prices to cut now` : "When to reprice next, and importing sales",
          due ? <b className="gold">{due}</b> : <IconHourglass width={16} height={16} />,
        )}
      </div>
    );
  }
  return (
    <aside
      className={`toolbox panel ${names ? "" : pane === "prices" ? "toolbox--icons" : "toolbox--slim"}`}
    >
      <div className="toolbox__head">
        <Tabs<Pane>
          value={pane}
          onChange={show}
          tabs={[
            { id: "prices", label: "Prices" },
            { id: "reprice", label: "Reprice", count: due },
          ]}
        />
        <button
          type="button"
          className="btn btn--ghost btn--sm btn--icon"
          onClick={() => setOpen(false)}
          title="Fold the toolbox away"
          aria-label="Close prices"
        >
          <IconX />
        </button>
      </div>
      {/* On the exchange page a row opens nothing: the page is the tool. */}
      {pane === "prices" ? (
        <PricesPane exchange={page !== "exchange"} />
      ) : (
        <RepricePane page={page} />
      )}
    </aside>
  );
}
