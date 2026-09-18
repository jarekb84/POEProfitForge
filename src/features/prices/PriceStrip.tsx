import { useEffect, useMemo, useState } from "react";
import type { PriceSnapshot } from "@/domain/entities";
import {
  CHAOS,
  type CurrencyName,
  DIVINE,
  EXALTED,
  formatDivine,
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
  const base = snapshot?.rates ?? NO_RATES;
  const [drafts, setDrafts] = useState<Record<string, Money>>(() => {
    const d: Record<string, Money> = {};
    for (const c of currencies) {
      const r = rateOf(base, c);
      // Pre-fill with the current rate in whatever denomination reads best,
      // never in the currency itself.
      const f = r === undefined ? undefined : formatDivine(r, base);
      d[c] =
        f && f.currency !== c
          ? { amount: f.amount, currency: f.currency }
          : { amount: r ?? 0, currency: DIVINE };
    }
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
            <span className="dim" style={{ fontSize: 11, minWidth: 54 }}>
              {r ? `(${perDivText(r)})` : ""}
            </span>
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
