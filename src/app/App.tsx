// The shell: the rail, the page the address names, the price toolbox beside it, and what starts with the app.
import { useEffect, useRef } from "react";
import { db } from "@/db/schema";
import { BatchesPage } from "@/features/batches/BatchesPage";
import { BatchPage } from "@/features/batches/BatchPage";
import { CraftPage } from "@/features/crafts/CraftPage";
import { CraftsPage } from "@/features/crafts/CraftsPage";
import { ExchangePage } from "@/features/exchange/ExchangePage";
import { InventoryPage } from "@/features/inventory/InventoryPage";
import { SalesImportProvider } from "@/features/inventory/useSalesImport";
import { refreshLeagueCatalogue } from "@/features/league/catalogue.repo";
import { LeagueLensControl } from "@/features/league/LeagueLens";
import { refreshIfStale } from "@/features/prices/market";
import { PriceToolbox } from "@/features/prices/PriceToolbox";
import { SettingsPage } from "@/features/settings/SettingsPage";
import { getSetting, SETTING_KEYS, setSetting, useLeague } from "@/features/settings/settings.repo";
import { SummaryPage } from "@/features/summary/SummaryPage";
import { ensureKnowledge, ensureModPool } from "@/knowledge/ready";
import {
  IconAnvil,
  IconChart,
  IconChest,
  IconExchange,
  IconGear,
  IconStack,
  LogoMark,
} from "@/ui/icons";
import { ToastProvider } from "@/ui/toast";
import { href, type Route, useRoute } from "./router";
import "./theme.css";

export function App() {
  const route = useRoute();
  useBootstrap();
  return (
    <ToastProvider>
      <SalesImportProvider>
        <div className="app">
          <Rail route={route} />
          <main className="content" data-scroll-root>
            <div
              className={`with-toolbox ${route.view === "inventory" ? "with-toolbox--wide" : ""}`}
            >
              <div className="page">
                <Page route={route} />
              </div>
              <PriceToolbox page={route.view} />
            </div>
          </main>
        </div>
      </SalesImportProvider>
    </ToastProvider>
  );
}

function Page({ route }: { route: Route }) {
  switch (route.view) {
    case "crafts":
      return <CraftsPage />;
    case "craft":
      return <CraftPage craftId={route.craftId} tab={route.tab} focus={route.focus} />;
    case "batch":
      return <BatchPage batchId={route.batchId} />;
    case "batches":
      return <BatchesPage tab={route.tab} />;
    case "inventory":
      return <InventoryPage tab={route.tab} />;
    case "summary":
      return <SummaryPage tab={route.tab} />;
    case "exchange":
      return <ExchangePage />;
    case "settings":
      return <SettingsPage />;
  }
}

function Rail({ route }: { route: Route }) {
  const items: Array<{
    route: Route;
    label: string;
    icon: React.ReactNode;
    match: Route["view"][];
  }> = [
    {
      route: { view: "crafts" },
      label: "Crafting",
      icon: <IconAnvil />,
      match: ["crafts", "craft"],
    },
    {
      route: { view: "batches" },
      label: "Batches",
      icon: <IconStack />,
      match: ["batches", "batch"],
    },
    {
      route: { view: "inventory" },
      label: "Inventory & sales",
      icon: <IconChest />,
      match: ["inventory"],
    },
    { route: { view: "summary" }, label: "Summary", icon: <IconChart />, match: ["summary"] },
    {
      route: { view: "exchange" },
      label: "Currency exchange",
      icon: <IconExchange />,
      match: ["exchange"],
    },
  ];
  return (
    <nav className="rail" aria-label="Main">
      <a
        href={href({ view: "crafts" })}
        title={`Profit Forge v${__APP_VERSION__}, built from ${__APP_COMMIT__}`}
        className="rail__brand"
      >
        <LogoMark className="rail__logo" />
        <span className="rail__wordmark">
          Profit
          <br />
          Forge
        </span>
        <span className="rail__version">v{__APP_VERSION__}</span>
      </a>
      {items.map((it) => (
        <a
          key={it.label}
          href={href(it.route)}
          className={`rail__btn ${it.match.includes(route.view) ? "rail__btn--active" : ""}`}
          title={it.label}
          aria-label={it.label}
        >
          {it.icon}
        </a>
      ))}
      <div className="rail__spacer" />
      <LeagueLensControl />
      <a
        href={href({ view: "settings" })}
        className={`rail__btn ${route.view === "settings" ? "rail__btn--active" : ""}`}
        title="Settings & backup"
        aria-label="Settings"
      >
        <IconGear />
      </a>
    </nav>
  );
}

/**
 * Startup: pull both vendored datasets in the background (every screen
 * eventually reads one of them, and grading needs the mod pool to place an
 * implicit against the affix ladder), refresh the league list (and on first
 * run pick its newest league), and make sure a reasonably fresh market snapshot
 * exists for the selected league so money can be normalized from the first
 * paste. Re-runs whenever the league changes, so switching in Settings pulls
 * that league's prices. Failures are silent here — the price strip surfaces
 * them on demand.
 */
function useBootstrap(): void {
  const ran = useRef(false);
  const league = useLeague();
  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    ensureKnowledge();
    ensureModPool();
    (async () => {
      await db.open();
      const leagues = await refreshLeagueCatalogue();
      const stored = await getSetting<string | undefined>(SETTING_KEYS.league, undefined);
      // Unreachable source: the user can pick a league in Settings.
      if (!stored && leagues?.[0]) await setSetting(SETTING_KEYS.league, leagues[0].name);
    })();
  }, []);
  useEffect(() => {
    refreshIfStale(league);
  }, [league]);
}
