import { useEffect, useMemo, useState } from "react";
import type { PriceSnapshot } from "@/domain/entities";
import {
  ANCHOR_CURRENCIES,
  anchorsOf,
  CHAOS,
  type CurrencyName,
  currencyAbbrev,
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
import { MoneyInput, MoneyText, SALE_CURRENCIES } from "@/ui/money";
import { CurrencyIcon, relativeTime } from "@/ui/primitives";
import { useToast } from "@/ui/toast";
import { commitManualRates, revertManualRate, useMarketRefresh } from "./market";
import { isOverridden } from "./overrides";
import { useLatestSnapshot } from "./snapshot.repo";

/** Drops divine and the anchor currencies: what is left is priced per unit. */
export function materialsOf(currencies: CurrencyName[]): CurrencyName[] {
  return [...new Set(currencies)].filter((c) => c !== DIVINE && !ANCHOR_CURRENCIES.includes(c));
}

/**
 * The page-header price readout: the three anchors that locate any price
 * (`1 div = N ex`, `1 div = N c`, `1 c = N ex`), any `extra` materials as
 * per-unit prices, the league and age, and a refresh button. Clicking a pill
 * opens the rate editor. Prices the selected league unless a `league` is
 * given (a batch page prices its batch's league, whatever is selected).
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

  const materials = materialsOf(extra);
  const edit = () => setEditing(true);

  return (
    <div className="row row--wrap" style={{ gap: 10 }}>
      <AnchorPills snapshot={snap} onClick={edit} />
      {materials.map((c) => (
        <PriceChip key={c} currency={c} snapshot={snap} onClick={edit} />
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
          currencies={[...ANCHOR_CURRENCIES, ...materials]}
          league={league}
          onClose={() => setEditing(false)}
          snapshot={snap}
        />
      )}
    </div>
  );
}

/**
 * Just the per-unit prices of some materials, for surfaces whose page header
 * already shows the anchors (a variant card, the profitability panel).
 * Clicking a chip opens the same rate editor.
 */
export function MaterialPrices({ currencies }: { currencies: CurrencyName[] }) {
  const league = useLeague();
  const snap = useLatestSnapshot(league);
  const [editing, setEditing] = useState(false);
  const materials = materialsOf(currencies);
  if (materials.length === 0) return <span className="dim">—</span>;
  return (
    <>
      {materials.map((c) => (
        <PriceChip key={c} currency={c} snapshot={snap} onClick={() => setEditing(true)} />
      ))}
      {editing && (
        <RateEditor
          currencies={[...ANCHOR_CURRENCIES, ...materials]}
          league={league}
          onClose={() => setEditing(false)}
          snapshot={snap}
        />
      )}
    </>
  );
}

/**
 * `1 div = N ex` · `1 div = N c` · `1 c = N ex`. The third is derived from
 * the first two and has no override of its own.
 */
export function AnchorPills({
  snapshot,
  onClick,
}: {
  snapshot: PriceSnapshot | undefined;
  onClick: () => void;
}) {
  const a = anchorsOf(snapshot?.rates);
  const market = anchorsOf(snapshot?.market);
  const state = (c: CurrencyName, marketN: number | undefined) =>
    isOverridden(snapshot, c)
      ? `manual override${marketN ? ` (market: ${ratioText(marketN)})` : ""}`
      : `${snapshot?.market ? "market" : "manual"} rate`;
  return (
    <>
      <AnchorPill
        base={DIVINE}
        unit={EXALTED}
        n={a.exPerDiv}
        overridden={isOverridden(snapshot, EXALTED)}
        title={`${EXALTED}: ${state(EXALTED, market.exPerDiv)} — click to edit`}
        onClick={onClick}
      />
      <AnchorPill
        base={DIVINE}
        unit={CHAOS}
        n={a.chaosPerDiv}
        overridden={isOverridden(snapshot, CHAOS)}
        title={`${CHAOS}: ${state(CHAOS, market.chaosPerDiv)} — click to edit`}
        onClick={onClick}
      />
      <AnchorPill
        base={CHAOS}
        unit={EXALTED}
        n={a.exPerChaos}
        title="Exalts per chaos — derived from the two rates beside it"
        onClick={onClick}
      />
    </>
  );
}

function AnchorPill({
  base,
  unit,
  n,
  overridden,
  title,
  onClick,
}: {
  base: CurrencyName;
  unit: CurrencyName;
  n: number | undefined;
  overridden?: boolean;
  title: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={`pill ${overridden ? "pill--override" : ""}`}
      onClick={onClick}
      title={title}
      style={{ cursor: "pointer" }}
    >
      <span className="pill__op">1</span>
      <CurrencyIcon currency={base} size={16} />
      <span className="pill__op">=</span>
      <span className={n ? "" : "warn"}>{n ? ratioText(n) : "?"}</span>
      <CurrencyIcon currency={unit} size={16} />
    </button>
  );
}

/**
 * One material as "icon = price": `[regal] = 22 ex`, with "1 ×" implied. The
 * price is stated in whatever denomination `formatDivine` picks; the other
 * readings (per div, in the other anchors) sit in the hover title.
 */
export function PriceChip({
  currency,
  snapshot,
  onClick,
}: {
  currency: CurrencyName;
  snapshot: PriceSnapshot | undefined;
  onClick: () => void;
}) {
  const rates = snapshot?.rates;
  const r = rates ? rateOf(rates, currency) : undefined;
  const overridden = isOverridden(snapshot, currency);
  const market = snapshot?.market ? rateOf(snapshot.market, currency) : undefined;
  const state = overridden
    ? `manual override${market && snapshot?.market ? ` (market: ${priceReadings(market, snapshot.market)[0]})` : ""}`
    : `${snapshot?.market ? "market" : "manual"} rate`;
  const title = [
    currency,
    ...(r && rates ? priceReadings(r, rates) : []),
    `${state} — click to edit`,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <button
      type="button"
      className={`pill ${overridden ? "pill--override" : ""}`}
      onClick={onClick}
      title={title}
      style={{ cursor: "pointer" }}
    >
      <CurrencyIcon currency={currency} size={16} />
      <span className="pill__op">=</span>
      {r && rates ? (
        <MoneyText divine={r} rates={rates} title={title} />
      ) : (
        <span className="warn">?</span>
      )}
    </button>
  );
}

/**
 * Every way of reading a unit price, chosen denomination first: "22 ex",
 * "0.4 c", "0.05 div", "18 per div". Only readings with a known rate.
 */
export function priceReadings(divine: number, rates: Rates): string[] {
  const shown = formatDivine(divine, rates).currency;
  const order = [shown, ...[EXALTED, CHAOS, DIVINE].filter((c) => c !== shown)];
  const out = order
    .filter((c) => rateOf(rates, c) !== undefined)
    .map((c) => `${formatDivine(divine, rates, { currency: c }).text} ${currencyAbbrev(c)}`);
  const perDiv = 1 / divine;
  if (perDiv >= 1) out.push(`${ratioText(perDiv)} per div`);
  return out;
}

/** A ratio such as "476" or "8.25": enough digits to read, no trailing zeros. */
export function ratioText(n: number): string {
  if (!Number.isFinite(n)) return "?";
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
              {r && r < 1 ? `${ratioText(1 / r)} per div` : ""}
            </span>
            {overridden && (
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                style={{ padding: "1px 6px", fontSize: 11 }}
                title={`Manual override — revert to the market rate${market ? ` (${ratioText(1 / market)} per div)` : ""}`}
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
