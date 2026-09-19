import { useEffect, useMemo, useState } from "react";
import type { PriceSnapshot } from "@/domain/entities";
import {
  CHAOS,
  type CurrencyName,
  DIVINE,
  EXALTED,
  type Money,
  type Rates,
  rateOf,
  resolveRateEntries,
} from "@/domain/money";
import { useLeague } from "@/features/settings/settings.repo";
import { IconRefresh, IconX } from "@/ui/icons";
import { MoneyInput, SALE_CURRENCIES } from "@/ui/money";
import { CurrencyIcon, relativeTime } from "@/ui/primitives";
import { useToast } from "@/ui/toast";
import { commitManualRates, revertManualRate, useMarketRefresh } from "./market";
import { isOverridden } from "./overrides";
import { useLatestSnapshot } from "./snapshot.repo";

/**
 * Compact "1 div = …" readout with a refresh button. Lives in page headers.
 * Prices the selected league unless a `league` is given (a batch page prices
 * its batch's league, whatever is selected).
 */
export function PriceStrip({
  extra = [],
  league: leagueProp,
}: {
  extra?: CurrencyName[];
  league?: string;
}) {
  const selected = useLeague();
  const league = leagueProp ?? selected;
  const snap = useLatestSnapshot(league);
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
        <RateChip key={c} currency={c} snapshot={snap} onClick={() => setEditing(true)} />
      ))}
      <span
        className={`kbd-hint ${snap ? "" : "warn"}`}
        title={snap ? `${snap.source} prices for ${snap.league ?? league ?? "?"}` : ""}
      >
        {snap
          ? `${snap.league ?? snap.source} · ${relativeTime(snap.takenAt)}`
          : `no ${league ?? ""} prices yet`}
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
        <RateEditor
          currencies={shown}
          league={league}
          onClose={() => setEditing(false)}
          snapshot={snap}
        />
      )}
    </div>
  );
}

export function RateChip({
  currency,
  snapshot,
  onClick,
}: {
  currency: CurrencyName;
  snapshot: PriceSnapshot | undefined;
  onClick: () => void;
}) {
  const r = snapshot ? rateOf(snapshot.rates, currency) : undefined;
  const overridden = isOverridden(snapshot, currency);
  const market = snapshot?.market ? rateOf(snapshot.market, currency) : undefined;
  const title = overridden
    ? `${currency}: manual override${market ? ` (market: ${perDivText(market)} / div)` : ""} — click to edit`
    : `${currency}: ${snapshot?.market ? "market" : "manual"} rate — click to edit`;
  return (
    <button
      type="button"
      className={`pill ${overridden ? "pill--override" : ""}`}
      onClick={onClick}
      title={title}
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
  if (n >= 10) return n.toFixed(1).replace(/\.0$/, "");
  return n.toFixed(2).replace(/\.?0+$/, "");
}

const NO_RATES: Rates = {};

/**
 * Inline rate editor. Each rate is stated as "one unit = amount + currency"
 * ("0.1 div", "60 ex", "5 c") and converted to divines through the snapshot;
 * nothing is guessed from the magnitude. Committing writes a new snapshot;
 * nothing frozen earlier changes.
 */
export function RateEditor({
  currencies,
  snapshot,
  league: leagueProp,
  onClose,
  onCommitted,
}: {
  currencies: CurrencyName[];
  snapshot: PriceSnapshot | undefined;
  /** League the new snapshot belongs to; the selected league by default. */
  league?: string;
  onClose: () => void;
  onCommitted?: (s: PriceSnapshot) => void;
}) {
  const selected = useLeague();
  const league = leagueProp ?? selected;
  const toast = useToast();
  const base = snapshot?.rates ?? NO_RATES;
  const [drafts, setDrafts] = useState<Record<string, Money>>(() => {
    const d: Record<string, Money> = {};
    // Always pre-filled in divines: typing "0.1" means 0.1 div unless the
    // user switches the unit (d / e / c). No denomination is ever inferred.
    for (const c of currencies) d[c] = { amount: rateOf(base, c) ?? 0, currency: DIVINE };
    return d;
  });
  // Only rates the user actually typed are committed; pre-fills are rounded
  // for display and must not silently rewrite the snapshot.
  const [touched, setTouched] = useState<Set<CurrencyName>>(() => new Set());
  const resolved = useMemo(
    () =>
      resolveRateEntries(
        currencies
          .filter((c) => touched.has(c))
          .map((c) => ({ currency: c, value: drafts[c] ?? { amount: 0, currency: DIVINE } })),
        base,
      ),
    [currencies, drafts, touched, base],
  );

  const commit = async () => {
    if (resolved.missing.length > 0) {
      toast.error(`No rate to convert through for ${resolved.missing.join(", ")}.`);
      return;
    }
    try {
      const s = await commitManualRates(resolved.rates, league, snapshot);
      onCommitted?.(s);
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <div
      className="inset row row--wrap"
      style={{ gap: 12, width: "100%" }}
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
      }}
      role="presentation"
    >
      {currencies.map((c) => {
        const r = touched.has(c) ? resolved.rates[c] : rateOf(base, c);
        const overridden = isOverridden(snapshot, c);
        const market = snapshot?.market ? rateOf(snapshot.market, c) : undefined;
        return (
          <span key={c} className="row" style={{ gap: 4 }} title={c}>
            1 <CurrencyIcon currency={c} size={18} /> =
            <MoneyInput
              size="sm"
              value={drafts[c] ?? { amount: 0, currency: DIVINE }}
              choices={SALE_CURRENCIES.filter((x) => x !== c)}
              onChange={(m) => {
                setDrafts((d) => ({ ...d, [c]: m }));
                setTouched((t) => new Set(t).add(c));
              }}
              onSubmit={commit}
              placeholder="?"
            />
            <span className="dim" style={{ fontSize: 11, minWidth: 64 }}>
              {r && r < 1 ? `${perDivText(r)} / div` : ""}
            </span>
            {overridden && (
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                style={{ padding: "1px 6px", fontSize: 11 }}
                title={`Manual override — revert to the market rate${market ? ` (${perDivText(market)} / div)` : ""}`}
                onClick={async () => {
                  const s = await revertManualRate(c, league, snapshot);
                  onCommitted?.(s);
                  onClose();
                }}
              >
                <IconRefresh /> market
              </button>
            )}
          </span>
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
