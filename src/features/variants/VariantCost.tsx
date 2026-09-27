// A variant's cost controls: typical base cost, hit estimate, the projection and its breakdown.
import { type ReactNode, useState } from "react";
import type { Variant } from "@/domain/entities";
import { EXALTED, type Money } from "@/domain/money";
import type { BuildBase } from "@/features/builds/bound";
import { MoneyInput, MoneyText } from "@/ui/money";
import { CurrencyIcon } from "@/ui/primitives";
import { HitChanceInput, HitTarget, SimulationButtons } from "./HitEstimate";
import { costPerHit, type ProjectedCost } from "./projectedCost";
import { updateVariant } from "./variant.repo";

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
  return (
    <>
      <div className="row row--wrap" style={{ gap: 14 }}>
        <span className="row" style={{ gap: 6 }}>
          <span className="label">Typical base cost</span>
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
          <span className="label">Hit chance</span>
          <HitChanceInput variant={variant} />
          <HitTarget variant={variant} />
          <SimulationButtons variant={variant} />
        </span>
        <span className="row" style={{ gap: 6 }}>
          <span className="label">Projected / item</span>
          <MoneyText divine={cost.totalDivine} size="lg" />
          {variant.hit?.chance !== undefined && (
            <>
              <span className="label">/ hit</span>
              <MoneyText divine={costPerHit(cost.totalDivine, variant.hit.chance) ?? 0} size="lg" />
            </>
          )}
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => setShowShares((s) => !s)}
          >
            {showShares ? "Hide" : "Cost breakdown"}
          </button>
        </span>
      </div>

      {showShares && (
        <table className="table table--compact" style={{ maxWidth: 520 }}>
          <thead>
            <tr>
              <th>Material</th>
              <th className="r">Qty</th>
              <th className="r">Cost</th>
              <th className="r">Share</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {cost.baseDivine !== undefined && (
              <ShareRow
                label={
                  cost.baseSource === "build" && buildBase
                    ? `Base (“${buildBase.tier.name}”)`
                    : "Base"
                }
                divine={cost.baseDivine}
                share={cost.baseDivine / cost.totalDivine}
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
              />
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}

function ShareRow({
  label,
  qty,
  divine,
  share,
}: {
  label: ReactNode;
  qty?: number;
  divine: number | undefined;
  share: number | undefined;
}) {
  return (
    <tr>
      <td>{label}</td>
      <td className="r">{qty ?? ""}</td>
      <td className="r">
        {divine === undefined ? (
          <span className="warn">no price</span>
        ) : (
          <MoneyText divine={divine} />
        )}
      </td>
      <td className="r">{share === undefined ? "—" : `${Math.round(share * 100)}%`}</td>
      <td style={{ width: 120 }}>
        <div className="bar">
          <div className="bar__fill" style={{ width: `${Math.round((share ?? 0) * 100)}%` }} />
        </div>
      </td>
    </tr>
  );
}
