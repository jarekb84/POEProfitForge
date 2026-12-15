// A variant's cost and odds, side by side: what an attempt costs (and its breakdown), and how often it hits.
import { type ReactNode, useState } from "react";
import type { Variant } from "@/domain/entities";
import { EXALTED, type Money, type Rates } from "@/domain/money";
import type { BuildBase } from "@/features/builds/bound";
import { PriceCells, PriceHeads } from "@/features/prices/PriceColumns";
import { useRates } from "@/features/prices/snapshot.repo";
import { MoneyInput, MoneyText } from "@/ui/money";
import { CurrencyIcon } from "@/ui/primitives";
import { HitChanceInput, HitTarget, SimulationButtons } from "./HitEstimate";
import { costPerHit, type ProjectedCost } from "./projectedCost";
import { updateVariant } from "./variant.repo";

/**
 * Two groups, each with what belongs to it. Cost: the typical base, the
 * projection per item (and per hit, once the odds are known) and the
 * breakdown behind it, which opens in place. Odds: the hit chance, what a
 * hit is, and the simulation it came from.
 */
export function VariantCost({
  variant,
  cost,
  buildBase,
}: {
  variant: Variant;
  cost: ProjectedCost;
  /** The base search's price (the variant's own, else its build's), which stands in while no estimate is typed. */
  buildBase: BuildBase | undefined;
}) {
  const [showShares, setShowShares] = useState(false);
  const rates = useRates();
  const perHit =
    variant.hit?.chance !== undefined
      ? costPerHit(cost.totalDivine, variant.hit.chance)
      : undefined;
  return (
    <div className="grid-2 variant-cost">
      <div className="inset stack" style={{ gap: 8 }}>
        <div className="row row--between">
          <span className="label">Cost per attempt</span>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => setShowShares((s) => !s)}
            aria-expanded={showShares}
          >
            {showShares ? "Hide breakdown" : "Breakdown"}
          </button>
        </div>
        <span className="row row--wrap" style={{ gap: 6 }}>
          <span className="label">Typical base</span>
          <MoneyInput
            size="sm"
            value={variant.baseEstimate ?? { amount: 0, currency: EXALTED }}
            onChange={(baseEstimate: Money) => updateVariant(variant.id, { baseEstimate })}
          />
          {buildBase && cost.baseSource === "build" && (
            <span
              className="subtle"
              title={`Read live from the base search “${buildBase.tier.name}”. Type an estimate to override it.`}
            >
              from “{buildBase.tier.name}”: <MoneyText divine={buildBase.divine} />
            </span>
          )}
        </span>
        <span className="row row--wrap" style={{ gap: 6 }}>
          <span className="label">Projected</span>
          <MoneyText divine={cost.totalDivine} size="lg" />
          <span className="subtle">/ item</span>
          {perHit !== undefined && (
            <>
              <span className="dim">·</span>
              <MoneyText divine={perHit} size="lg" />
              <span className="subtle">/ hit</span>
            </>
          )}
        </span>
        {showShares && <CostBreakdown cost={cost} buildBase={buildBase} rates={rates} />}
      </div>
      <div className="inset stack" style={{ gap: 8 }}>
        <span className="label">Odds</span>
        <span className="row row--wrap" style={{ gap: 6 }}>
          <span className="label">Hit chance</span>
          <HitChanceInput variant={variant} />
          <HitTarget variant={variant} />
        </span>
        <SimulationButtons variant={variant} />
      </div>
    </div>
  );
}

/** The projection, line by line: the base and each material, in ex, c and div, with its share. */
function CostBreakdown({
  cost,
  buildBase,
  rates,
}: {
  cost: ProjectedCost;
  buildBase: BuildBase | undefined;
  rates: Rates | undefined;
}) {
  return (
    <table className="table table--compact">
      <thead>
        <tr>
          <th />
          <th className="r">Qty</th>
          <PriceHeads />
          <th className="r">Share</th>
        </tr>
      </thead>
      <tbody>
        {cost.baseDivine !== undefined && (
          <ShareRow
            label={
              cost.baseSource === "build" && buildBase ? `Base (“${buildBase.tier.name}”)` : "Base"
            }
            divine={cost.baseDivine}
            share={cost.baseDivine / cost.totalDivine}
            rates={rates}
          />
        )}
        {cost.materials.map((m) => (
          <ShareRow
            key={m.currency}
            label={
              <span className="row" style={{ gap: 6 }}>
                <CurrencyIcon currency={m.currency} size={18} /> {m.currency}
              </span>
            }
            qty={m.qty}
            divine={m.divine}
            share={m.share}
            rates={rates}
          />
        ))}
      </tbody>
    </table>
  );
}

function ShareRow({
  label,
  qty,
  divine,
  share,
  rates,
}: {
  label: ReactNode;
  qty?: number;
  divine: number | undefined;
  share: number | undefined;
  rates: Rates | undefined;
}) {
  return (
    <tr>
      <td>{label}</td>
      <td className="r">{qty ?? ""}</td>
      <PriceCells divine={divine} rates={rates} />
      <td className="r">{share === undefined ? "—" : `${Math.round(share * 100)}%`}</td>
    </tr>
  );
}
