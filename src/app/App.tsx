import { useEffect, useRef } from "react";
import { db } from "@/db/schema";
import { BatchPage } from "@/features/batches/BatchPage";
import { CraftPage } from "@/features/crafts/CraftPage";
import { CraftsPage } from "@/features/crafts/CraftsPage";
import { InventoryPage } from "@/features/inventory/InventoryPage";
import { priceSource, refreshMarketSnapshot } from "@/features/prices/market";
import { latestSnapshot } from "@/features/prices/snapshot.repo";
import { SettingsPage } from "@/features/settings/SettingsPage";
import { getSetting, SETTING_KEYS, setSetting } from "@/features/settings/settings.repo";
import { SummaryPage } from "@/features/summary/SummaryPage";
import { IconAnvil, IconChart, IconChest, IconGear, LogoMark } from "@/ui/icons";
import { ensureKnowledge } from "@/ui/primitives";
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
        <main className="content">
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
      return <CraftPage craftId={route.craftId} tab={route.tab} />;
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
      <a href={href({ view: "crafts" })} title="Profit Forge" className="rail__logo">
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
 * First-run setup: pick the current league from the price source and take an
 * initial market snapshot so money can be normalized from the first paste.
 * Failures are silent here — the price strip surfaces them on demand.
 */
function useBootstrap(): void {
  const ran = useRef(false);
  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    ensureKnowledge();
    (async () => {
      await db.open();
      let league = await getSetting<string | undefined>(SETTING_KEYS.league, undefined);
      if (!league) {
        try {
          const leagues = await priceSource.leagues();
          league = leagues[0];
        } catch {
          league = undefined;
        }
        if (league) await setSetting(SETTING_KEYS.league, league);
      }
      if (league && !(await latestSnapshot())) {
        try {
          await refreshMarketSnapshot(league);
        } catch {
          /* shown in the price strip */
        }
      }
    })();
  }, []);
}
