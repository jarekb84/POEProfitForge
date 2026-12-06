import { useEffect, useState } from "react";
import { backupFileName, exportBackup, importBackup, resetAllData } from "@/db/backup";
import { db } from "@/db/schema";
import { priceSource } from "@/features/prices/market";
import { PriceStrip } from "@/features/prices/PriceStrip";
import VERSION from "@/knowledge/vendor/ee2/VERSION.json";
import REPOE from "@/knowledge/vendor/repoe/VERSION.json";
import { IconDownload, IconTrash, IconUpload } from "@/ui/icons";
import { ConfirmButton } from "@/ui/inputs";
import { PageTitle, Panel } from "@/ui/primitives";
import { useGuarded, useToast } from "@/ui/toast";
import { GradingWeightsPanel } from "./GradingWeightsPanel";
import { DEFAULT_LEAGUE, SETTING_KEYS, setSetting, useLeague } from "./settings.repo";

export function SettingsPage() {
  const league = useLeague();
  const toast = useToast();
  const guarded = useGuarded();
  const [leagues, setLeagues] = useState<string[]>([]);
  const [importMode, setImportMode] = useState<"replace" | "merge">("replace");

  useEffect(() => {
    priceSource
      .leagues()
      .then(setLeagues)
      .catch(() => setLeagues([]));
  }, []);

  const doExport = async () => {
    const file = await exportBackup(db);
    const blob = new Blob([JSON.stringify(file, null, 1)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = backupFileName();
    a.click();
    URL.revokeObjectURL(url);
    toast.notify("Backup downloaded.");
  };

  const doImport = (file: File) =>
    guarded(async () => {
      const json = JSON.parse(await file.text());
      const r = await importBackup(db, json, importMode);
      const n = Object.values(r.counts).reduce((a, b) => a + b, 0);
      toast.notify(`Imported ${n} records (${r.mode}).`);
    });

  const selected = league ?? "";
  const options = leagues.length > 0 ? leagues : [DEFAULT_LEAGUE];

  return (
    <>
      <PageTitle right={<PriceStrip />}>Settings</PageTitle>
      <div className="grid-2">
        <Panel title="League & prices">
          <div className="stack">
            <label className="field">
              <span className="label">League (for market prices and trade links)</span>
              <select
                className="input"
                value={selected}
                onChange={(e) => setSetting(SETTING_KEYS.league, e.target.value)}
              >
                {!selected && <option value="">Select a league…</option>}
                {selected && !options.includes(selected) && (
                  <option value={selected}>{selected}</option>
                )}
                {options.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
            <p className="subtle" style={{ margin: 0, fontSize: 12.5 }}>
              Prices come from {priceSource.name} through the proxy. Every purchase, material
              application and sale is frozen against the snapshot current at that moment; refreshing
              never changes past figures.
            </p>
          </div>
        </Panel>

        <Panel title="Backup">
          <div className="stack">
            <p className="subtle" style={{ margin: 0, fontSize: 12.5 }}>
              Everything lives in this browser's IndexedDB. Export regularly; a cleared site-data
              wipes it.
            </p>
            <div className="row">
              <button type="button" className="btn btn--primary" onClick={doExport}>
                <IconDownload /> Export backup
              </button>
            </div>
            <div className="row row--wrap">
              <ConfirmButton
                className="btn btn--danger"
                confirmText="Wipe everything? Click again."
                title="Delete every craft, variant, batch, item and price snapshot in this browser"
                onConfirm={async () => {
                  await resetAllData(db);
                  toast.notify("All data wiped.");
                }}
              >
                <IconTrash /> Reset all data
              </ConfirmButton>
              <span className="dim" style={{ fontSize: 12 }}>
                Export first — there is no undo.
              </span>
            </div>
            <div className="row row--wrap">
              <label className="btn">
                <IconUpload /> Import backup…
                <input
                  type="file"
                  accept="application/json,.json"
                  style={{ display: "none" }}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) doImport(f);
                    e.target.value = "";
                  }}
                />
              </label>
              <select
                className="input input--sm"
                value={importMode}
                onChange={(e) => setImportMode(e.target.value as "replace" | "merge")}
              >
                <option value="replace">Replace everything</option>
                <option value="merge">Merge (keep local records)</option>
              </select>
            </div>
          </div>
        </Panel>
      </div>

      <GradingWeightsPanel />

      <Panel title="About">
        <p className="subtle" style={{ margin: 0, fontSize: 12.5 }}>
          Profit Forge <code>v{__APP_VERSION__}</code>, built from commit{" "}
          <code>{__APP_COMMIT__}</code>. Item and modifier data vendored from{" "}
          <a href={`https://github.com/${VERSION.repo}`} target="_blank" rel="noreferrer">
            Exiled Exchange 2
          </a>{" "}
          (MIT) at commit <code>{VERSION.commit.slice(0, 10)}</code>, pulled{" "}
          {new Date(VERSION.vendoredAt).toLocaleDateString()}. Tiers and affix types are read from
          the game's own item text (Advanced Mod Descriptions), not from a database. What can roll
          on a base comes from the{" "}
          <a href={`https://github.com/${REPOE.repo}`} target="_blank" rel="noreferrer">
            RePoE
          </a>{" "}
          poe2 export at commit <code>{REPOE.commit.slice(0, 10)}</code> (game {REPOE.gameVersion}).
        </p>
      </Panel>
    </>
  );
}
