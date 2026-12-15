// The summary's headline tiles: revenue, cost, profit, unsold stock, losing groups.
import { MoneyText } from "@/ui/money";
import type { ProfitLine } from "./profit";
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
            {total.unsold > 0 ? (
              <>waiting {formatDays(total.avgUnsoldAgeDays)} on average</>
            ) : (
              "all sold"
            )}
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
      {losses > 0 && (
        <Tile label="Losing groups" text={String(losses)} tone="loss" sub={`of ${groups}`} />
      )}
    </div>
  );
}

function Tile({
  label,
  divine,
  text,
  sub,
  tone,
  signed,
}: {
  label: string;
  divine?: number;
  text?: string;
  sub?: React.ReactNode;
  tone?: "gain" | "loss";
  signed?: boolean;
}) {
  return (
    <div className={`tile ${tone ? `tile--${tone}` : ""}`}>
      <div className="tile__label">{label}</div>
      {divine !== undefined ? (
        <MoneyText divine={divine} size="big" tone={tone ?? "none"} signed={signed} />
      ) : (
        <span className={`money money--big ${tone ?? ""}`}>{text}</span>
      )}
      {sub && <div className="tile__sub">{sub}</div>}
    </div>
  );
}
