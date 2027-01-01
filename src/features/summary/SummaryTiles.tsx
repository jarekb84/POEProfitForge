// The summary's headline tiles: revenue, cost, profit, unsold stock, its projection, losing groups.
import { columnAmountText } from "@/domain/money";
import { MoneyRange, MoneyText } from "@/ui/money";
import { type ProfitLine, projectedProfit } from "./profit";
import { useProjectionFloor } from "./projectionFloor";
import { formatDays } from "./SummaryColumns";

/** One league's totals as big figures, each with a line of context under it. */
export function SummaryTiles({
  total,
  losses,
  groups,
}: {
  total: ProfitLine;
  /** Groups that lost money, of `groups`. */
  losses: number;
  groups: number;
}) {
  return (
    <div className="tiles mb" style={{ marginBottom: 16 }}>
      <Tile label="Revenue" divine={total.revenue} sub={`${total.sold} sold`} />
      <Tile
        label="Cost"
        divine={total.cost}
        sub={
          <>
            bases <MoneyText divine={total.baseCost} /> · materials{" "}
            <MoneyText divine={total.craftCost} />
          </>
        }
      />
      <Tile
        label={total.profit >= 0 ? "Profit" : "Loss"}
        divine={total.profit}
        tone={total.profit >= 0 ? "gain" : "loss"}
        signed
        sub={total.multiple !== undefined ? `${total.multiple.toFixed(2)}× cost` : undefined}
      />
      <Tile
        label="Unsold"
        text={String(total.unsold)}
        sub={
          <>
            {total.unsold > 0 ? <>avg {formatDays(total.avgUnsoldAgeDays)} old</> : "all sold"}
            {total.scrapped > 0 && (
              <>
                {" "}
                · {total.scrapped} scrapped, lost{" "}
                <MoneyText divine={total.scrappedCost} tone="loss" />
              </>
            )}
          </>
        }
      />
      <ProjectionTile p={total} />
      {losses > 0 && (
        <Tile label="Losing groups" text={String(losses)} tone="loss" sub={`of ${groups}`} />
      )}
    </div>
  );
}

/**
 * What the stock still for sale makes once sold, as a range: the low end
 * if the priced items fetch the set share of what they would go for now
 * (Settings → Projections), the high end if they fetch all of it. Under it,
 * a small table says where it comes from: what was asked as it stands by
 * now, sunk, and how many items have no price yet. The hovers spell each one out.
 */
function ProjectionTile({ p }: { p: ProfitLine }) {
  const floor = useProjectionFloor();
  const range = projectedProfit(p, floor);
  if (!range) return null;
  const unpriced = p.unsold - p.priced;
  const pct = Math.round(floor * 100);
  const items = (n: number) => `${n} item${n === 1 ? "" : "s"}`;
  const div = (n: number) => `${columnAmountText(n)} div`;
  const unpricedTitle = `${items(unpriced)} unsold with no asking price yet, which cost ${div(p.unpricedCost)}: left out of the projection until priced`;
  return (
    <Tile
      label="Projected"
      title={[
        `Profit on the unsold stock that has an asking price, once sold: from ${pct}% of what it would go for now (low) up to all of it (high).`,
        `asked: the asking prices of those ${items(p.priced)}, ${div(p.asking)}`,
        `now: what they would go for by now, ${div(p.askingNow)}. Prices slide the longer stock waits.`,
        `sunk: what they cost, ${div(p.pricedCost)}`,
        unpriced > 0 ? `unpriced: ${unpricedTitle}` : "",
        "How prices slide, and the low end, are in Settings → Projections.",
      ]
        .filter(Boolean)
        .join("\n")}
      tone={range.low >= 0 ? "gain" : range.high < 0 ? "loss" : undefined}
      figure={
        <MoneyRange
          low={range.low}
          high={range.high}
          size="big"
          signed
          tone={range.low >= 0 ? "gain" : range.high < 0 ? "loss" : "none"}
        />
      }
      sub={
        <table className="tile__table">
          <thead>
            <tr>
              <th title="What they would go for by now: prices slide the longer stock waits">
                now
              </th>
              <th title="What those items cost">sunk</th>
              {unpriced > 0 && <th title={unpricedTitle}>unpriced</th>}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>
                <MoneyText divine={p.askingNow} />
              </td>
              <td>
                <MoneyText divine={p.pricedCost} />
              </td>
              {unpriced > 0 && <td title={unpricedTitle}>{items(unpriced)}</td>}
            </tr>
          </tbody>
        </table>
      }
    />
  );
}

function Tile({
  label,
  divine,
  text,
  figure,
  sub,
  tone,
  signed,
  title,
}: {
  label: string;
  divine?: number;
  text?: string;
  /** The big figure, drawn by the caller (a range). */
  figure?: React.ReactNode;
  sub?: React.ReactNode;
  tone?: "gain" | "loss";
  signed?: boolean;
  title?: string;
}) {
  return (
    <div className={`tile ${tone ? `tile--${tone}` : ""}`} title={title}>
      <div className="tile__label">{label}</div>
      {figure ??
        (divine !== undefined ? (
          <MoneyText divine={divine} size="big" tone={tone ?? "none"} signed={signed} />
        ) : (
          <span className={`money money--big ${tone ?? ""}`}>{text}</span>
        ))}
      {sub && <div className="tile__sub">{sub}</div>}
    </div>
  );
}
