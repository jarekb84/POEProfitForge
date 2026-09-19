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
  perDivineEntry,
  type Rates,
  rateOf,
  resolveRateEntries,
  unitsPerDivine,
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
  if (materials.length === 0) return <span className="dim">—</span>;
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
 * Inline rate editor, written the way the user says it. Anchors are
 * `1 div = [N] ex` and `1 div = [N] c` (`1 c = N ex` is derived, read-only);
 * every other currency is `1 [unit] = [amount] [div|ex|c]`, pre-filled in
 * the denomination its current price is shown in. Nothing is inferred from
 * magnitude; the picker is explicit. Pre-fills are rounded for display and
 * only touched rows commit. Committing writes a new snapshot; nothing frozen
 * earlier changes.
 */
export function RateEditor({
  materials: materialsProp,
  snapshot,
  league: leagueProp,
  onClose,
  onCommitted,
}: {
  /** Anchors are always shown; these are the per-unit rows beneath them. */
  materials: CurrencyName[];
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
  const materials = useMemo(() => materialsOf(materialsProp), [materialsProp]);
  // "1 div = N": the number the user reads on the anchor pill.
  const [perDiv, setPerDiv] = useState<Record<CurrencyName, number>>(() => {
    const d: Record<CurrencyName, number> = {};
    for (const c of ANCHOR_CURRENCIES) {
      const n = unitsPerDivine(base, c);
      d[c] = n === undefined ? 0 : Number(ratioText(n));
    }
    return d;
  });
  // "1 unit = amount + denomination", pre-filled as the chip shows it.
  const [drafts, setDrafts] = useState<Record<CurrencyName, Money>>(() => {
    const d: Record<CurrencyName, Money> = {};
    for (const c of materials) {
      const r = rateOf(base, c);
      const f = r === undefined ? undefined : formatDivine(r, base);
      d[c] = f ? { amount: f.amount, currency: f.currency } : { amount: 0, currency: EXALTED };
    }
    return d;
  });
  const [touched, setTouched] = useState<Set<CurrencyName>>(() => new Set());
  const touch = (c: CurrencyName) => setTouched((t) => new Set(t).add(c));

  const resolved = useMemo(
    () =>
      resolveRateEntries(
        [
          ...ANCHOR_CURRENCIES.filter((c) => touched.has(c)).map((c) =>
            perDivineEntry(c, perDiv[c] ?? 0),
          ),
          ...materials
            .filter((c) => touched.has(c))
            .map((c) => ({ currency: c, value: drafts[c] ?? { amount: 0, currency: EXALTED } })),
        ],
        base,
      ),
    [materials, drafts, perDiv, touched, base],
  );
  // What the snapshot would say if committed now; drives the derived anchor.
  const preview = useMemo(() => ({ ...base, ...resolved.rates }), [base, resolved.rates]);
  const derived = anchorsOf(preview).exPerChaos;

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

  const revert = async (c: CurrencyName) => {
    const s = await revertManualRate(c, league, snapshot);
    onCommitted?.(s);
    onClose();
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
      {ANCHOR_CURRENCIES.map((c) => (
        <span key={c} className="row" style={{ gap: 4 }} title={c}>
          1 <CurrencyIcon currency={DIVINE} size={18} /> =
          <RatioInput
            value={perDiv[c] ?? 0}
            onChange={(n) => {
              setPerDiv((d) => ({ ...d, [c]: n }));
              touch(c);
            }}
            onSubmit={commit}
          />
          <CurrencyIcon currency={c} size={18} />
          <RevertButton currency={c} snapshot={snapshot} onRevert={revert} />
        </span>
      ))}
      <span className="row dim" style={{ gap: 4 }} title="Derived from the two anchors">
        1 <CurrencyIcon currency={CHAOS} size={18} /> ={" "}
        <span style={{ fontVariantNumeric: "tabular-nums" }}>
          {derived === undefined ? "?" : ratioText(derived)}
        </span>
        <CurrencyIcon currency={EXALTED} size={18} />
      </span>
      {materials.map((c) => (
        <span key={c} className="row" style={{ gap: 4 }} title={c}>
          1 <CurrencyIcon currency={c} size={18} /> =
          <MoneyInput
            size="sm"
            value={drafts[c] ?? { amount: 0, currency: EXALTED }}
            choices={SALE_CURRENCIES}
            onChange={(m) => {
              setDrafts((d) => ({ ...d, [c]: m }));
              touch(c);
            }}
            onSubmit={commit}
            placeholder="?"
          />
          <RevertButton currency={c} snapshot={snapshot} onRevert={revert} />
        </span>
      ))}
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

/** Bare number for a ratio ("480"); live, Enter submits the editor. */
function RatioInput({
  value,
  onChange,
  onSubmit,
}: {
  value: number;
  onChange: (n: number) => void;
  onSubmit: () => void;
}) {
  const [text, setText] = useState(value ? String(value) : "");
  return (
    <input
      className="input input--num input--sm"
      inputMode="decimal"
      placeholder="?"
      value={text}
      onFocus={(e) => e.target.select()}
      onChange={(e) => {
        setText(e.target.value);
        const n = Number.parseFloat(e.target.value);
        onChange(Number.isFinite(n) ? n : 0);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          onSubmit();
        }
      }}
    />
  );
}

/** "market" button beside an overridden rate; reverts to the market figure. */
function RevertButton({
  currency,
  snapshot,
  onRevert,
}: {
  currency: CurrencyName;
  snapshot: PriceSnapshot | undefined;
  onRevert: (c: CurrencyName) => void;
}) {
  if (!isOverridden(snapshot, currency)) return null;
  const market = snapshot?.market ? rateOf(snapshot.market, currency) : undefined;
  const reading =
    market === undefined || !snapshot?.market
      ? undefined
      : ANCHOR_CURRENCIES.includes(currency)
        ? `1 div = ${ratioText(1 / market)} ${currencyAbbrev(currency)}`
        : priceReadings(market, snapshot.market)[0];
  return (
    <button
      type="button"
      className="btn btn--ghost btn--sm"
      style={{ padding: "1px 6px", fontSize: 11 }}
      title={`Manual override — revert to the market rate${reading ? ` (${reading})` : ""}`}
      onClick={() => onRevert(currency)}
    >
      <IconRefresh /> market
    </button>
  );
}
