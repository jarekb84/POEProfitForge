// A trade search being named, linked, counted and priced in one pass.
import { type ComponentProps, type KeyboardEvent, useState } from "react";
import type { Build, OutcomeTier } from "@/domain/craft";
import type { Money } from "@/domain/money";
import { knowledge } from "@/knowledge";
import { describeSearch } from "@/knowledge/trade-describe";
import { decodeTradeLink } from "@/knowledge/trade-link";
import { MoneyInput } from "@/ui/money";
import { CountInput, formatListings, NO_PRICE, TIER_COLUMNS, useReading } from "./searchReading";

/**
 * Name → Tab → trade link → Tab → listed → Tab → price (→ base → build); Enter or
 * Done commits, Escape cancels. The name may stay empty: it is then written
 * from the link, and follows it when the link changes. A new tier is fully recorded in one pass; on
 * an existing one, empty count and price keep the last reading.
 */
export function TierEditRow({
  tier,
  rowProps,
  builds,
  onDone,
  onCancel,
}: {
  tier: OutcomeTier;
  /** Another search can be dropped past this one while it is edited. */
  rowProps?: ComponentProps<"tr">;
  builds: Build[];
  onDone: (p: Partial<OutcomeTier> & { name: string }) => void;
  onCancel: () => void;
}) {
  const reading = useReading();
  const [name, setName] = useState(tier.autoName ? "" : tier.name);
  const [url, setUrl] = useState(tier.tradeUrl ?? "");
  const [count, setCount] = useState("");
  const [price, setPrice] = useState<Money>(NO_PRICE);
  const [buildId, setBuildId] = useState(tier.buildId ?? "");
  const [base, setBase] = useState(tier.base ?? false);
  const done = async () => {
    const u = url.trim();
    const tradeUrl = u ? (/^https?:\/\//.test(u) ? u : `https://${u}`) : undefined;
    const typed = name.trim();
    const query = !typed && tradeUrl ? await decodeTradeLink(tradeUrl) : undefined;
    if (query) await knowledge.load();
    const written = query && describeSearch(query).text;
    onDone({
      // Never lose a search for want of a name: one that names itself keeps the last it had.
      name: typed || written || (tier.autoName ? tier.name : ""),
      autoName: typed ? undefined : true,
      tradeUrl,
      buildId: buildId || undefined,
      base: base || undefined,
      ...reading(count, price, tradeUrl),
    });
  };
  // Only a text field's Enter commits: on the currency button it opens the menu.
  const keys = (e: KeyboardEvent) => {
    if ((e.target as HTMLElement).tagName !== "INPUT" || e.defaultPrevented) return;
    if (e.key === "Enter") {
      e.preventDefault();
      void done();
    }
    if (e.key === "Escape") onCancel();
  };
  return (
    <tr {...rowProps}>
      <td colSpan={TIER_COLUMNS}>
        <span className="row row--wrap" style={{ gap: 6 }} onKeyDown={keys} role="presentation">
          <input
            className="input input--sm grow"
            placeholder={
              tier.autoName
                ? `${tier.name} (from its link)`
                : "Search name — or leave empty: named from its link"
            }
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
