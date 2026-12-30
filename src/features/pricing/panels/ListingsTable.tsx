// Captured listings as rows: sorted by any column, capped by price, each opening into what its score is made of.
import { useMemo, useState } from "react";
import { shortStat } from "@/knowledge/trade-describe";
import { NumberField } from "@/ui/inputs";
import { MoneyAsPaid, MoneyText } from "@/ui/money";
import { type Sorters, SortHeader, useSort } from "@/ui/sort";
import { durationText } from "@/ui/time";
import { useOpenRows, VirtualList } from "@/ui/VirtualList";
import type { Offer } from "../offers";
import { roundPoints } from "../score";
import { ListedLines, ListingTip } from "./ListingTip";

const COLUMNS = 6;
/** Named in the row; the rest are in the detail. */
const NAMED = 3;

type Column = "score" | "site" | "price" | "listed" | "name";
const SORTERS: Sorters<Offer, Column> = {
  score: (o) => o.score,
  site: (o) => o.site,
  price: (o) => o.divine,
  listed: (o) => o.hours,
  name: (o) => o.listing.name,
};
const keyOf = (o: Offer) => o.key;

export function ListingsTable({
  offers,
  good = () => false,
}: {
  offers: readonly Offer[];
  /** Those as good as the item being priced stand out. */
  good?: (o: Offer) => boolean;
}) {
  const [cap, setCap] = useState<number>();
  const shown = useMemo(() => offers.filter((o) => o.divine <= (cap ?? Infinity)), [offers, cap]);
  const { sorted, sort, toggle } = useSort<Offer, Column>(shown, SORTERS, {
    key: "score",
    dir: -1,
  });
  const rows = useOpenRows();
  // The item under the pointer, drawn under its row, out of the way of the figures.
  const [hover, setHover] = useState<{ offer: Offer; top: number }>();
  const head = { sort, onSort: toggle };
  return (
    <div className="listings" onMouseLeave={() => setHover(undefined)}>
      <div className="row subtle" style={{ gap: 6 }}>
        Up to
        <NumberField value={cap} onCommit={setCap} min={0} placeholder="any" suffix="div" />
        <span className="dim">
          {shown.length} of {offers.length}
        </span>
      </div>
      <table className="table table--compact">
        <thead>
          <tr>
            <th className="r">
              <SortHeader label="Score" column="score" {...head} title="By your weights" />
            </th>
            <th className="r">
              <SortHeader
                label="Site"
                column="site"
                {...head}
                title="The sum the trade site showed, by the weights of that search"
              />
            </th>
            <th className="r">
              <SortHeader label="Price" column="price" {...head} />
            </th>
            <th>
              <SortHeader label="Listed" column="listed" {...head} />
            </th>
            <th>
              <SortHeader label="Item" column="name" {...head} />
            </th>
            <th>Mostly</th>
          </tr>
        </thead>
        <VirtualList
          table={{ columns: COLUMNS }}
          items={sorted}
          getKey={keyOf}
          estimateSize={27}
          renderItem={(o) => (
            <>
              <tr
                className="listings__row"
                onClick={() => {
                  setHover(undefined);
                  rows.toggle(o.key);
                }}
                onMouseEnter={(e) => {
                  const row = e.currentTarget.getBoundingClientRect();
                  const box = e.currentTarget.closest(".listings")?.getBoundingClientRect();
                  // Open, the row shows all of it already.
                  setHover(
                    box && !rows.isOpen(o.key)
                      ? { offer: o, top: row.bottom - box.top + 2 }
                      : undefined,
                  );
                }}
                aria-expanded={rows.isOpen(o.key)}
              >
                <td className={`r num ${good(o) ? "gold-text" : ""}`}>{o.score}</td>
                <td className="r num dim">{o.site}</td>
                <td className="r">
                  {o.listing.price && (
                    <MoneyAsPaid money={{ ...o.listing.price, divine: o.divine }} />
                  )}
                </td>
                <td className="dim">{o.hours === undefined ? "" : durationText(o.hours / 24)}</td>
                <td>
                  {o.listing.name}
                  {o.listing.corrupted && <span className="loss"> corrupted</span>}
                </td>
                <td className="subtle">
                  {o.parts
                    .slice(0, NAMED)
                    .map((p) => `${shortStat(p.ref)} ${Math.round(p.points)}`)
                    .join(" · ")}
                </td>
              </tr>
              {rows.isOpen(o.key) && <Detail offer={o} />}
            </>
          )}
        />
      </table>
      {hover && (
        <div className="popover listings__tip" style={{ top: hover.top }}>
          <ListingTip offer={hover.offer} />
        </div>
      )}
    </div>
  );
}

/** The score taken apart, then the lines that brought nothing. */
function Detail({ offer: { listing, parts, divine } }: { offer: Offer }) {
  return (
    <tr>
      <td colSpan={COLUMNS}>
        <div className="grid-2">
          <div>
            {parts.map((p) => (
              <div key={p.ref} className="weights__mod">
                <span className="num">{roundPoints(p.points)}</span> {p.ref}{" "}
                <span className="dim">
                  {p.value} × {p.weight}
                  {p.times !== 1 && ` × ${p.times} together`}
                </span>
              </div>
            ))}
          </div>
          <div>
            <div className="dim">
              {listing.base}
              {listing.itemLevel && `, item level ${listing.itemLevel}`}, now{" "}
              <MoneyText divine={divine} />
            </div>
            <ListedLines modifiers={listing.modifiers} />
          </div>
        </div>
      </td>
    </tr>
  );
}
