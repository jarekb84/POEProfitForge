import { useEffect, useState } from "react";
import type { PriceSnapshot } from "@/domain/entities";
import { CHAOS, type CurrencyName, DIVINE, EXALTED, type Rates, rateOf } from "@/domain/money";
import { useLeague } from "@/features/settings/settings.repo";
import { IconRefresh, IconX } from "@/ui/icons";
import { CurrencyIcon, relativeTime } from "@/ui/primitives";
import { useToast } from "@/ui/toast";
import { commitManualRates, useMarketRefresh } from "./market";
import { useLatestSnapshot } from "./snapshot.repo";

/** Compact "1 div = …" readout with a refresh button. Lives in page headers. */
export function PriceStrip({ extra = [] }: { extra?: CurrencyName[] }) {
  const league = useLeague();
  const snap = useLatestSnapshot();
  const { refresh, busy, error } = useMarketRefresh(league);
  const toast = useToast();
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (error) toast.error(`Price refresh failed: ${error}`);
  }, [error, toast]);

  const shown = [
    EXALTED,
    CHAOS,
    ...extra.filter((c) => c !== EXALTED && c !== CHAOS && c !== DIVINE),
  ];

  return (
    <div className="row row--wrap" style={{ gap: 10 }}>
      <span className="subtle" style={{ fontSize: 12 }}>
        1 <CurrencyIcon currency={DIVINE} size={16} /> =
      </span>
      {shown.map((c) => (
        <RateChip key={c} currency={c} rates={snap?.rates} onClick={() => setEditing(true)} />
      ))}
      <span
        className={`kbd-hint ${snap ? "" : "warn"}`}
        title={snap ? `${snap.source} · ${snap.league ?? ""}` : ""}
      >
        {snap ? `${snap.source} · ${relativeTime(snap.takenAt)}` : "no prices yet"}
      </span>
      <button
        type="button"
        className="btn btn--sm btn--ghost"
        onClick={() => refresh()}
        disabled={busy}
        title={`Refresh from ${league} market`}
      >
        <IconRefresh /> {busy ? "…" : "Refresh"}
      </button>
      {editing && (
        <RateEditor currencies={shown} onClose={() => setEditing(false)} snapshot={snap} />
      )}
    </div>
  );
}

function RateChip({
  currency,
  rates,
  onClick,
}: {
  currency: CurrencyName;
  rates: Rates | undefined;
  onClick: () => void;
}) {
  const r = rates ? rateOf(rates, currency) : undefined;
  return (
    <button
      type="button"
      className="pill"
      onClick={onClick}
      title={`Edit ${currency} rate`}
      style={{ cursor: "pointer" }}
    >
      <span className={r ? "" : "warn"}>{r ? perDivText(r) : "?"}</span>
      <CurrencyIcon currency={currency} size={16} />
    </button>
  );
}

/** "567" for cheap currencies (units per divine) or "3.2 div" for expensive ones. */
export function perDivText(rate: number): string {
  if (rate >= 1) return `${trim(rate)} div`;
  return trim(1 / rate);
}
function trim(n: number): string {
  if (n >= 100) return String(Math.round(n));
  if (n >= 10) return n.toFixed(1);
  return n.toFixed(2).replace(/\.?0+$/, "");
}

/**
 * Inline rate editor. Values are entered the way people think about them:
 * "units per divine" for cheap currencies, "divines each" for expensive ones.
 * Committing writes a new snapshot; nothing frozen earlier changes.
 */
export function RateEditor({
  currencies,
  snapshot,
  onClose,
  onCommitted,
}: {
  currencies: CurrencyName[];
  snapshot: PriceSnapshot | undefined;
  onClose: () => void;
  onCommitted?: (s: PriceSnapshot) => void;
}) {
  const league = useLeague();
  const toast = useToast();
  const [drafts, setDrafts] = useState<Record<string, string>>(() => {
    const d: Record<string, string> = {};
    for (const c of currencies) {
      const r = snapshot ? rateOf(snapshot.rates, c) : undefined;
      d[c] = r === undefined ? "" : r >= 1 ? trim(r) : trim(1 / r);
    }
    return d;
  });

  const commit = async () => {
    const overrides: Rates = {};
    for (const c of currencies) {
      const t = (drafts[c] ?? "").trim();
      if (!t) continue;
      const n = Number.parseFloat(t);
      if (!Number.isFinite(n) || n <= 0) continue;
      const wasExpensive = (snapshot ? (rateOf(snapshot.rates, c) ?? 0) : 0) >= 1;
      overrides[c] = wasExpensive ? n : 1 / n;
    }
    try {
      const s = await commitManualRates(overrides, league, snapshot);
      onCommitted?.(s);
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <div className="inset row row--wrap" style={{ gap: 10, width: "100%" }}>
      {currencies.map((c) => {
        const r = snapshot ? rateOf(snapshot.rates, c) : undefined;
        const expensive = (r ?? 0) >= 1;
        return (
          <label key={c} className="row" style={{ gap: 4 }}>
            <CurrencyIcon currency={c} size={18} />
            <input
              className="input input--sm input--num"
              value={drafts[c] ?? ""}
              onChange={(e) => setDrafts((d) => ({ ...d, [c]: e.target.value }))}
              onKeyDown={(e) => {
                if (e.key === "Enter") commit();
                if (e.key === "Escape") onClose();
              }}
              placeholder="?"
            />
            <span className="dim" style={{ fontSize: 11 }}>
              {expensive ? "div each" : "per div"}
            </span>
          </label>
        );
      })}
      <button type="button" className="btn btn--sm btn--primary" onClick={commit}>
        Use these rates
      </button>
      <button
        type="button"
        className="btn btn--sm btn--ghost btn--icon"
        onClick={onClose}
        title="Cancel"
      >
        <IconX />
      </button>
    </div>
  );
}
