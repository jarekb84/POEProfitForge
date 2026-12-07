import { type KeyboardEvent, useState } from "react";
import { href } from "@/app/router";
import type { Build, CountReading, OutcomeTier, Variant } from "@/domain/entities";
import { DIVINE, freeze, type Money } from "@/domain/money";
import { useLatestSnapshot, useSnapshot } from "@/features/prices/snapshot.repo";
import { IconArrowRight, IconEdit, IconExternal, IconPlus, IconX } from "@/ui/icons";
import { MoneyAsPaid, MoneyInput, MoneyText } from "@/ui/money";
import { Pill } from "@/ui/primitives";
import { ageDays, shortDate, stalenessClass } from "@/ui/time";
import { useGuarded, useToast } from "@/ui/toast";

/** One trade search at rest (link, name, listings, price, re-check) and in edit mode. */

export const TIER_COLUMNS = 6;

const COUNT = new Intl.NumberFormat();
const NO_PRICE: Money = { amount: 0, currency: DIVINE };

/** "1,234" */
export function formatListings(l: CountReading): string {
  return COUNT.format(l.count);
}

/** A count as typed ("1,234"), stamped now; undefined when nothing was typed. */
export function countReading(text: string): CountReading | undefined {
  const digits = text.replace(/\D/g, "");
  return digits ? { count: Number(digits), at: new Date().toISOString() } : undefined;
}

/**
 * A check of the trade search as typed: how many listed, what it's priced
 * at. Either part may be empty and is then left as it was; the price freezes
 * against the latest snapshot.
 */
function useReading(): (count: string, price: Money) => Partial<OutcomeTier> {
  const snapshot = useLatestSnapshot();
  const toast = useToast();
  return (count, price) => {
    const at = new Date().toISOString();
    const p: Partial<OutcomeTier> = {};
    const listings = countReading(count);
    if (listings) p.listings = listings;
    if (price.amount > 0) {
      if (snapshot) p.observed = { price: freeze(price, snapshot.rates, snapshot.id), at };
      else toast.error("No price snapshot — refresh prices first.");
    }
    return p;
  };
}

/** A count as typed: digits only, grouping allowed. Listings by default. */
export function CountInput({
  value,
  onChange,
  onEnter,
  placeholder = "listed",
  title = "How many listings the trade search shows",
}: {
  value: string;
  onChange: (v: string) => void;
  onEnter?: () => void;
  placeholder?: string;
  title?: string;
}) {
  return (
    <input
      className="input input--num input--sm"
      style={{ width: 70 }}
      inputMode="numeric"
      placeholder={placeholder}
      title={title}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter" && onEnter) {
          e.preventDefault();
          onEnter();
        }
      }}
    />
  );
}

export function TierRow({
  tier,
  craftId,
  variants = [],
  onPatch,
  onEdit,
  onRemove,
  onAddVariant,
}: {
  tier: OutcomeTier;
  craftId: string;
  /** For a base search: the variants starting from it. */
  variants?: Variant[];
  onPatch: (p: Partial<OutcomeTier>) => void;
  onEdit: () => void;
  onRemove: () => void;
  /** For a base search: a variant starting from it. */
  onAddVariant?: () => void;
}) {
  const snapshot = useLatestSnapshot();
  const observedSnap = useSnapshot(tier.observed?.price.snapshotId);
  // An observation frozen in another league is named, not aged: it is a different unit.
  const observedLeague =
    observedSnap && snapshot && observedSnap.league !== snapshot.league
      ? observedSnap.league
      : undefined;
  const guarded = useGuarded();
  const reading = useReading();
  const [count, setCount] = useState("");
  const [price, setPrice] = useState<Money>(NO_PRICE);
  const age = ageDays(tier.observed?.at);
  const empty = !count.trim() && price.amount <= 0;

  const record = () => {
    if (empty) return;
    const p = reading(count, price);
    if (!p.listings && !p.observed) return;
    return guarded(() => {
      onPatch(p);
      setCount("");
      setPrice(NO_PRICE);
    });
  };

  return (
    <tr>
      <td>
        {tier.tradeUrl ? (
          <a
            className="btn btn--sm btn--icon"
            href={tier.tradeUrl}
            target="_blank"
            rel="noreferrer"
            title={`Open trade search — ${tier.tradeUrl}`}
          >
            <IconExternal />
          </a>
        ) : (
          <span
            className="btn btn--sm btn--icon"
            style={{ opacity: 0.3 }}
            title="No trade link yet"
          >
            <IconExternal />
          </span>
        )}
      </td>
      <td className="tiers__name">
        {tier.name}{" "}
        {tier.base && (
          <Pill tone="muted" size="xs" title="Base search — tracked here, left out of the spread">
            base
          </Pill>
        )}
        {variants.map((v) => (
          <a
            key={v.id}
            className="subtle"
            style={{ marginLeft: 8 }}
            href={href({ view: "craft", craftId, tab: "variants", focus: v.id })}
            title="A variant starting from this base"
          >
            <IconArrowRight width={12} height={12} /> {v.name}
          </a>
        ))}
      </td>
      <td className="r num">
        {tier.listings ? (
          <span
            className={stalenessClass(tier.listings.at)}
            title={`Counted ${new Date(tier.listings.at).toLocaleString()}`}
          >
            {formatListings(tier.listings)}
          </span>
        ) : (
          <span className="dim">—</span>
        )}
      </td>
      <td>
        {tier.observed && observedLeague ? (
          <span
            className="lrow__meta warn"
            title={`Observed in ${observedLeague} on ${new Date(tier.observed.at).toLocaleString()} — a different economy. Open the trade search and record what it sells for now.`}
          >
            <MoneyAsPaid money={tier.observed.price} divine={tier.observed.price.divine} /> in{" "}
            {observedLeague} · re-check
          </span>
        ) : tier.observed ? (
          <span
            className={`lrow__meta ${stalenessClass(tier.observed.at)}`}
            title={`Observed ${new Date(tier.observed.at).toLocaleString()}`}
          >
            <MoneyAsPaid money={tier.observed.price} divine={tier.observed.price.divine} /> ={" "}
            <MoneyText divine={tier.observed.price.divine} /> · {shortDate(tier.observed.at)}
            {age !== undefined && age > 3 && ` (${Math.round(age)}d old)`}
          </span>
        ) : (
          <span className="lrow__meta warn">never</span>
        )}
      </td>
      <td>
        <span className="row" style={{ gap: 4 }}>
          <CountInput value={count} onChange={setCount} onEnter={record} />
          <MoneyInput
            size="sm"
            value={price}
            onChange={setPrice}
            onSubmit={record}
            placeholder="seen at"
          />
          <button
            type="button"
            className="btn btn--sm btn--primary"
            onClick={record}
            disabled={empty}
          >
            Record
          </button>
        </span>
      </td>
      <td>
        <span className="row" style={{ gap: 2, justifyContent: "flex-end" }}>
          {onAddVariant && (
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={onAddVariant}
              title="A variant starting from this base — the build's plan copied, with this search as its base link and price"
            >
              <IconPlus /> Variant
            </button>
          )}
          <button
            type="button"
            className="btn btn--ghost btn--sm btn--icon"
            title="Edit name, link and build"
            onClick={onEdit}
          >
            <IconEdit />
          </button>
          <button
            type="button"
            className="btn btn--ghost btn--sm btn--icon btn--danger"
            title="Remove search"
            onClick={onRemove}
          >
            <IconX />
          </button>
        </span>
      </td>
    </tr>
  );
}

/**
 * Name → Tab → trade link → Tab → listed → Tab → price (→ base → build); Enter or
 * Done commits, Escape cancels. A new tier is fully recorded in one pass; on
 * an existing one, empty count and price keep the last reading.
 */
export function TierEditRow({
  tier,
  builds,
  onDone,
  onCancel,
}: {
  tier: OutcomeTier;
  builds: Build[];
  onDone: (p: Partial<OutcomeTier> & { name: string }) => void;
  onCancel: () => void;
}) {
  const reading = useReading();
  const [name, setName] = useState(tier.name);
  const [url, setUrl] = useState(tier.tradeUrl ?? "");
  const [count, setCount] = useState("");
  const [price, setPrice] = useState<Money>(NO_PRICE);
  const [buildId, setBuildId] = useState(tier.buildId ?? "");
  const [base, setBase] = useState(tier.base ?? false);
  const done = () => {
    const u = url.trim();
    onDone({
      name: name.trim(),
      tradeUrl: u ? (/^https?:\/\//.test(u) ? u : `https://${u}`) : undefined,
      buildId: buildId || undefined,
      base: base || undefined,
      ...reading(count, price),
    });
  };
  // Only a text field's Enter commits: on the currency button it opens the menu.
  const keys = (e: KeyboardEvent) => {
    if ((e.target as HTMLElement).tagName !== "INPUT" || e.defaultPrevented) return;
    if (e.key === "Enter") {
      e.preventDefault();
      done();
    }
    if (e.key === "Escape") onCancel();
  };
  return (
    <tr>
      <td colSpan={TIER_COLUMNS}>
        <span className="row row--wrap" style={{ gap: 6 }} onKeyDown={keys} role="presentation">
          <input
            className="input input--sm grow"
            placeholder="Search name — e.g. “2P2S + rarity”"
            value={name}
            // biome-ignore lint/a11y/noAutofocus: entering edit mode places the caret in the name
            autoFocus
            onChange={(e) => setName(e.target.value)}
            style={{ minWidth: 220 }}
          />
          <input
            className="input input--sm"
            placeholder="https://www.pathofexile.com/trade2/search/…"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            style={{ width: 300 }}
          />
          <CountInput
            value={count}
            onChange={setCount}
            placeholder={tier.listings ? formatListings(tier.listings) : "listed"}
          />
          <MoneyInput size="sm" value={price} onChange={setPrice} placeholder="seen at" />
          <label
            className="row"
            style={{ gap: 4 }}
            title="A search for the base itself: tracked here, left out of the profitability spread"
          >
            <input
              type="checkbox"
              checked={base}
              onChange={(e) => setBase(e.target.checked)}
              style={{ accentColor: "var(--gold)" }}
            />
            <span className="dim">base</span>
          </label>
          {builds.length > 0 && (
            <select
              className="input input--sm"
              value={buildId}
              title="Build this search belongs to"
              onChange={(e) => setBuildId(e.target.value)}
            >
              <option value="">No build</option>
              {builds.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          )}
          <button type="button" className="btn btn--sm btn--primary" onClick={done}>
            Done
          </button>
          <button type="button" className="btn btn--ghost btn--sm" onClick={onCancel}>
            Cancel
          </button>
        </span>
      </td>
    </tr>
  );
}
