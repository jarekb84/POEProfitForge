// The market's main rates as chips over a page, their age and the refresh.
import { useEffect, useState } from "react";
import {
  ANCHOR_CURRENCIES,
  anchorsOf,
  CHAOS,
  type CurrencyName,
  DIVINE,
  EXALTED,
  rateOf,
} from "@/domain/money";
import type { PriceSnapshot } from "@/domain/snapshot";
import { ImportSalesButton } from "@/features/inventory/ImportSalesButton";
import { useLeague } from "@/features/settings/settings.repo";
import { IconRefresh } from "@/ui/icons";
import { MoneyText } from "@/ui/money";
import { CurrencyIcon } from "@/ui/primitives";
import { relativeTime } from "@/ui/time";
import { useToast } from "@/ui/toast";
import { useMarketRefresh } from "./market";
import { isOverridden } from "./overrides";
import { RateEditor } from "./RateEditor";
import { priceReadings, ratioText } from "./readings";
import { useLatestSnapshot } from "./snapshot.repo";

/** Drops divine and the anchor currencies: what is left is priced per unit. */
export function materialsOf(currencies: CurrencyName[]): CurrencyName[] {
  return [...new Set(currencies)].filter((c) => c !== DIVINE && !ANCHOR_CURRENCIES.includes(c));
}

/**
 * The page-header price readout: the three anchors that locate any price
 * (`1 div = N ex`, `1 div = N c`, `1 c = N ex`), any `extra` materials as
 * per-unit prices, the league and age, and a refresh button; before them,
 * importing sales, wanted from anywhere. Clicking a pill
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
      {/* A batch has it in its own heading, whatever its stage. */}
      {!leagueProp && <ImportSalesButton />}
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
          materials={materials}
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
  if (materials.length === 0) return null;
  return (
    <>
      {materials.map((c) => (
        <PriceChip key={c} currency={c} snapshot={snap} onClick={() => setEditing(true)} />
      ))}
      {editing && (
        <RateEditor
          materials={materials}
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
