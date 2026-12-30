// Rates corrected by hand, written the way a player says them.
import { useMemo, useState } from "react";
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
import type { PriceSnapshot } from "@/domain/snapshot";
import { useLeague } from "@/features/settings/settings.repo";
import { IconRefresh, IconX } from "@/ui/icons";
import { MoneyInput, SALE_CURRENCIES } from "@/ui/money";
import { CurrencyIcon } from "@/ui/primitives";
import { useGuarded, useToast } from "@/ui/toast";
import { commitManualRates, revertManualRate } from "./market";
import { isOverridden } from "./overrides";
import { materialsOf } from "./PriceStrip";
import { priceReadings, ratioText } from "./readings";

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
  const guarded = useGuarded();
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
    await guarded(async () => {
      const s = await commitManualRates(resolved.rates, league, snapshot);
      onCommitted?.(s);
      onClose();
    });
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
