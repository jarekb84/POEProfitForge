import { useEffect, useRef } from "react";
import { db } from "@/db/schema";
import { BatchPage } from "@/features/batches/BatchPage";
import { CraftPage } from "@/features/crafts/CraftPage";
import { CraftsPage } from "@/features/crafts/CraftsPage";
import { InventoryPage } from "@/features/inventory/InventoryPage";
import { LeagueLensControl } from "@/features/league/LeagueLens";
import { priceSource, refreshIfStale } from "@/features/prices/market";
import { SettingsPage } from "@/features/settings/SettingsPage";
import { getSetting, SETTING_KEYS, setSetting, useLeague } from "@/features/settings/settings.repo";
import { SummaryPage } from "@/features/summary/SummaryPage";
import { ensureKnowledge, ensureModPool } from "@/knowledge/ready";
import { IconAnvil, IconChart, IconChest, IconGear, LogoMark } from "@/ui/icons";
import { ToastProvider } from "@/ui/toast";
import { href, type Route, useRoute } from "./router";
import "./theme.css";

export function App() {
  const route = useRoute();
  useBootstrap();
  return (
    <ToastProvider>
      <div className="app">
        <Rail route={route} />
        <main className="content" data-scroll-root>
          <div className="page">
            <Page route={route} />
          </div>
        </main>
      </div>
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
    case "inventory":
      return <InventoryPage />;
    case "summary":
      return <SummaryPage craftId={route.craftId} />;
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
      match: ["crafts", "craft", "batch"],
    },
    {
      route: { view: "inventory" },
      label: "Inventory & sales",
      icon: <IconChest />,
      match: ["inventory"],
    },
    { route: { view: "summary" }, label: "Summary", icon: <IconChart />, match: ["summary"] },
  ];
  return (
    <nav className="rail" aria-label="Main">
      <a
        href={href({ view: "crafts" })}
        title={`Profit Forge v${__APP_VERSION__} (${__APP_COMMIT__})`}
        className="rail__logo"
      >
        <LogoMark />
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
 * implicit against the affix ladder), pick the current league from the price
 * source on first run, and make sure a reasonably fresh market snapshot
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
      const stored = await getSetting<string | undefined>(SETTING_KEYS.league, undefined);
      if (stored) return;
      try {
        const leagues = await priceSource.leagues();
        if (leagues[0]) await setSetting(SETTING_KEYS.league, leagues[0]);
      } catch {
        /* the user can pick a league in Settings */
      }
    })();
  }, []);
  useEffect(() => {
    refreshIfStale(league);
  }, [league]);
}
