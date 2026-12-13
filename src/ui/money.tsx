import { type KeyboardEvent, type RefObject, useEffect, useMemo, useRef, useState } from "react";
import {
  CHAOS,
  type CurrencyName,
  currencyAbbrev,
  DIVINE,
  EXALTED,
  type FormatOptions,
  type FrozenMoney,
  formatDivine,
  type Money,
  type Rates,
  rateOf,
} from "@/domain/money";
import { asPaidReadings } from "@/features/prices/readings";
import { useRates, useSnapshot } from "@/features/prices/snapshot.repo";
import { knowledge } from "@/knowledge";
import { useKnowledge } from "@/knowledge/ready";
import { CurrencyIcon } from "./primitives";

/**
 * The one way a divine figure is rendered. Picks a sane denomination via
 * `formatDivine`, shows the orb icon, and exposes the ratio on hover.
 *
 * Which rates state it: a figure frozen at one moment (a material used, a
 * sale, a profit) passes `at`, its snapshot, so "4 c" paid reads back as
 * 4 c and not as today's chaos worth of the same divines. Sums across many
 * moments (a batch, a day, a league) read at the current rates.
 */
export function MoneyText({
  divine,
  rates: ratesProp,
  at,
  tone,
  size,
  signed,
  currency,
  title,
}: {
  divine: number | undefined;
  /** Rates to format with; defaults to `at`'s, then the current snapshot's. */
  rates?: Rates;
  /** The snapshot the figure was frozen against. */
  at?: string;
  tone?: "auto" | "gain" | "loss" | "none";
  size?: "lg" | "big";
  signed?: boolean;
  currency?: CurrencyName;
  title?: string;
}) {
  const current = useRates();
  const frozenAt = useSnapshot(at);
  // Until its snapshot loads (a warm, shared read) the current rates stand in.
  const rates = ratesProp ?? frozenAt?.rates ?? current;
  if (divine === undefined || Number.isNaN(divine)) return <span className="dim">—</span>;
  const opts: FormatOptions = { signed, currency };
  const f = formatDivine(divine, rates, opts);
  const toneClass =
    tone === "gain" || (tone === "auto" && divine > 0)
      ? "gain"
      : tone === "loss" || (tone === "auto" && divine < 0)
        ? "loss"
        : "";
  const hover =
    title ??
    [
      ratioTitle(divine, f.currency, rates),
      frozenAt && !ratesProp ? `at the rates of ${shortStamp(frozenAt.takenAt)}` : "",
    ]
      .filter(Boolean)
      .join(" · ");
  return (
    <span className={`money ${size ? `money--${size}` : ""} ${toneClass}`} title={hover}>
      <span className="num">{f.text}</span>
      <CurrencyIcon currency={f.currency} size={size === "big" ? 28 : size === "lg" ? 24 : 18} />
    </span>
  );
}

function ratioTitle(divine: number, shownIn: CurrencyName, rates: Rates | undefined): string {
  const parts = [`${divine.toFixed(4)} div`];
  if (shownIn !== DIVINE && rates) {
    const r = rateOf(rates, shownIn);
    if (r) parts.push(`1 div = ${(1 / r).toFixed(1)} ${currencyAbbrev(shownIn)}`);
  }
  return parts.join(" · ");
}

const STAMP_FORMAT = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

function shortStamp(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "an earlier snapshot" : STAMP_FORMAT.format(d);
}

/**
 * An amount exactly as it was paid or received ("4 c"), never re-converted.
 * The hover reads it in the other currencies at the rates it was frozen
 * against, with those rates: the snapshot taken with it.
 */
export function MoneyAsPaid({ money }: { money: FrozenMoney }) {
  const snap = useSnapshot(money.snapshotId);
  return (
    <span
      className="money"
      title={asPaidReadings(money, snap?.rates, snap && shortStamp(snap.takenAt))}
    >
      <span className="num">{trimNumber(money.amount)}</span>
      <CurrencyIcon currency={money.currency} size={18} />
    </span>
  );
}

const TRIM_FORMAT = new Intl.NumberFormat("en-US", { maximumFractionDigits: 3 });

function trimNumber(n: number): string {
  return Number.isInteger(n) ? String(n) : TRIM_FORMAT.format(n);
}

/* ------------------------------ currency picker ------------------------------ */

export const SALE_CURRENCIES: CurrencyName[] = [DIVINE, EXALTED, CHAOS];

/**
 * Compact currency chooser with orb icons. `choices` is pre-scoped by the
 * caller (sale currencies, a variant's materials) — never the full catalogue
 * unless `searchable` is set.
 */
function CurrencyPicker({
  value,
  onChange,
  choices = SALE_CURRENCIES,
  searchable = false,
  size = "md",
}: {
  value: CurrencyName;
  onChange: (c: CurrencyName) => void;
  choices?: CurrencyName[];
  searchable?: boolean;
  size?: "sm" | "md";
}) {
  const ready = useKnowledge();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const ref = useRef<HTMLDivElement>(null);

  const list = useMemo(() => {
    if (!searchable || !q.trim()) return choices;
    if (!ready) return choices;
    return knowledge.searchCurrency(q, 12).map((c) => c.name);
  }, [choices, q, ready, searchable]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  const choose = (c: CurrencyName) => {
    onChange(c);
    setOpen(false);
    setQ("");
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, list.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter") {
      const c = list[active];
      if (c) {
        e.preventDefault();
        choose(c);
      }
    } else if (e.key === "Escape") setOpen(false);
  };

  return (
    <div ref={ref} style={{ position: "relative", display: "inline-block" }}>
      <button
        type="button"
        className={`btn ${size === "sm" ? "btn--sm" : ""}`}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          // Quick cycle without opening: press the first letter of a choice.
          const k = e.key.toLowerCase();
          const hit = choices.find(
            (c) => currencyAbbrev(c).startsWith(k) || c.toLowerCase().startsWith(k),
          );
          if (hit && !open && k.length === 1) {
            e.preventDefault();
            onChange(hit);
          } else onKey(e);
        }}
        title={value}
        aria-haspopup="listbox"
      >
        <CurrencyIcon currency={value} size={size === "sm" ? 16 : 20} />
        <span>{currencyAbbrev(value)}</span>
      </button>
      {open && (
        <div className="popover" role="listbox" style={{ top: "100%", left: 0, marginTop: 4 }}>
          {searchable && (
            <input
              className="input input--sm"
              placeholder="Search currency…"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setActive(0);
              }}
              onKeyDown={onKey}
              style={{ width: "100%", marginBottom: 4 }}
              // biome-ignore lint/a11y/noAutofocus: the popover exists to be typed into
              autoFocus
            />
          )}
          {list.map((c, i) => (
            <div
              key={c}
              className={`popover__item ${i === active ? "popover__item--active" : ""}`}
              onClick={() => choose(c)}
              onKeyDown={(e) => e.key === "Enter" && choose(c)}
              onMouseEnter={() => setActive(i)}
              role="option"
              aria-selected={c === value}
              tabIndex={-1}
            >
              <CurrencyIcon currency={c} size={18} />
              <span>{c}</span>
            </div>
          ))}
          {list.length === 0 && <div className="popover__item dim">No matches</div>}
        </div>
      )}
    </div>
  );
}

/**
 * Amount + currency, keyboard-first. Enter submits; the currency can be
 * cycled without leaving the number field using the first letter of its
 * name (d / e / c).
 */
export function MoneyInput({
  value,
  onChange,
  onSubmit,
  choices,
  autoFocus,
  placeholder = "0",
  size = "md",
  inputRef,
}: {
  value: Money;
  onChange: (m: Money) => void;
  onSubmit?: () => void;
  choices?: CurrencyName[];
  autoFocus?: boolean;
  placeholder?: string;
  size?: "sm" | "md";
  /** For callers that need to focus the field after mount (autoFocus is mount-only). */
  inputRef?: RefObject<HTMLInputElement | null>;
}) {
  const [text, setText] = useState(value.amount ? String(value.amount) : "");
  useEffect(() => {
    // Keep local text in sync when the parent resets the value.
    if (value.amount === 0 && text !== "" && Number(text) !== 0) setText("");
  }, [value.amount, text]);

  const list = choices ?? SALE_CURRENCIES;
  return (
    <span className="row" style={{ gap: 4 }}>
      <input
        ref={inputRef}
        className={`input input--num ${size === "sm" ? "input--sm" : ""}`}
        inputMode="decimal"
        placeholder={placeholder}
        value={text}
        // biome-ignore lint/a11y/noAutofocus: entry fields are meant to receive focus immediately
        autoFocus={autoFocus}
        onChange={(e) => {
          const t = e.target.value;
          setText(t);
          const n = Number.parseFloat(t);
          onChange({ amount: Number.isFinite(n) ? n : 0, currency: value.currency });
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && onSubmit) {
            e.preventDefault();
            onSubmit();
          } else if (/^[a-z]$/i.test(e.key) && !e.ctrlKey && !e.metaKey) {
            const k = e.key.toLowerCase();
            const hit = list.find((c) => currencyAbbrev(c).startsWith(k));
            if (hit) {
              e.preventDefault();
              onChange({ amount: value.amount, currency: hit });
            }
          }
        }}
      />
      <CurrencyPicker
        value={value.currency}
        choices={list}
        onChange={(currency) => onChange({ amount: value.amount, currency })}
        size={size}
      />
    </span>
  );
}
