import { useMemo } from "react";
import { href } from "@/app/router";
import type { Craft, Item, Variant } from "@/domain/entities";
import { MaterialPrices } from "@/features/prices/PriceStrip";
import { useLatestSnapshot, useSnapshotLeagues } from "@/features/prices/snapshot.repo";
import { formatChance } from "@/features/variants/projectedCost";
import { MoneyText } from "@/ui/money";
import { Empty, Panel, Pill, shortDate, stalenessClass } from "@/ui/primitives";
import { buildSections } from "./buildSections";
import { SearchesPanel } from "./SearchesPanel";
import { resultTiers, type TierSpread, type VariantSpread, variantSpread } from "./spread";
import { formatListings } from "./TierRow";

/**
 * Builds and their trade searches (top), then "given current prices, does
 * this craft still make money?": cost now (left) against what each search
 * last fetched (right), as a multiple, with both sides' observation dates so
 * either rotting is visible.
 */
export function BuildsTab({
  craft,
  variants,
  items,
}: {
  craft: Craft;
  variants: Variant[];
  items: Item[];
}) {
  const snapshot = useLatestSnapshot();
  // Which league each observation was frozen in, so an old league's price is
  // named rather than silently compared with today's cost.
  const observedIds = useMemo(
    () => craft.outcomeTiers.flatMap((t) => (t.observed ? [t.observed.price.snapshotId] : [])),
    [craft.outcomeTiers],
  );
  const leagueOf = useSnapshotLeagues(observedIds);
  const spreads = useMemo(
    () =>
      variants.map((v) =>
        variantSpread(
          craft,
          v,
          items.filter((i) => i.variantId === v.id),
          snapshot,
          (id) => leagueOf.get(id),
        ),
      ),
    [craft, variants, items, snapshot, leagueOf],
  );
  const materialCurrencies = useMemo(
    () => [...new Set(variants.flatMap((v) => v.standard.map((s) => s.currency)))],
    [variants],
  );

  return (
    <>
      <SearchesPanel craft={craft} />
      <Panel
        flourish
        title="Still profitable?"
        right={
          <div className="row row--wrap" style={{ gap: 8 }}>
            <MaterialPrices currencies={materialCurrencies} />
          </div>
        }
      >
        {variants.length === 0 && <Empty title="No variants to price" />}
        {resultTiers(craft).length === 0 && variants.length > 0 && (
          <div className="warn mb" style={{ fontSize: 12.5 }}>
            Add trade searches with observed prices above to see the spread.
          </div>
        )}
        <div className="stack gap-lg">
          {spreads.map((s) => (
            <SpreadCard key={s.variant.id} craft={craft} spread={s} />
          ))}
        </div>
      </Panel>
    </>
  );
}

function SpreadCard({ craft, spread: s }: { craft: Craft; spread: VariantSpread }) {
  const best = s.tiers
    .filter((t) => t.multiple !== undefined)
    .sort((a, b) => (b.multiple ?? 0) - (a.multiple ?? 0))[0];
  return (
    <div className="inset">
      <div className="row row--between row--wrap mb">
        <div className="row">
          <span className="heading heading--md">{s.variant.name}</span>
          {best?.multiple !== undefined && (
            <Pill
              tone={best.multiple >= 2 ? "gain" : best.multiple >= 1 ? "warn" : "loss"}
              title={`Best search: ${best.tier.name}`}
            >
              up to {best.multiple.toFixed(1)}× cost{s.costPerHitDivine !== undefined && " per hit"}
            </Pill>
          )}
        </div>
        <a
          className="btn btn--ghost btn--sm"
          href={href({ view: "craft", craftId: craft.id, tab: "variants" })}
        >
          Edit plan
        </a>
      </div>
      <div className="grid-2">
        <div>
          <div className="label mb">Cost per item, right now</div>
          <table className="table table--compact">
            <tbody>
              <tr>
                <td>Materials</td>
                <td className="r">
                  <MoneyText divine={s.materialsDivine} />
                </td>
                <td className={`dim ${stalenessClass(s.costObservedAt, 1)}`}>
                  {s.costObservedAt ? `prices ${shortDate(s.costObservedAt)}` : "no prices"}
                </td>
              </tr>
              <tr>
                <td>Base</td>
                <td className="r">
                  {s.baseDivine !== undefined ? (
                    <MoneyText divine={s.baseDivine} />
                  ) : (
                    <span className="warn">unknown</span>
                  )}
                </td>
                <td className="dim">
                  {s.baseSource === "none" ? "set a base estimate on the variant" : s.baseSource}
                </td>
              </tr>
              <tr>
                <td>
                  <b>Total</b>
                </td>
                <td className="r">
                  <MoneyText
                    divine={s.costDivine}
                    size={s.costPerHitDivine === undefined ? "lg" : undefined}
                  />
                </td>
                <td className="warn">
                  {s.missing.length > 0 ? `unpriced: ${s.missing.join(", ")}` : ""}
                </td>
              </tr>
              {s.costPerHitDivine !== undefined && s.variant.hitChance !== undefined && (
                <>
                  <tr>
                    <td>Chance of a hit</td>
                    <td className="r num">{formatChance(s.variant.hitChance)}</td>
                    <td className="dim">
                      ≈ {(1 / s.variant.hitChance).toFixed(1)} attempts per hit
                    </td>
                  </tr>
                  <tr>
                    <td>
                      <b>Cost per hit</b>
                    </td>
                    <td className="r">
                      <MoneyText divine={s.costPerHitDivine} size="lg" />
                    </td>
                    <td className="dim">tier prices are weighed against this</td>
                  </tr>
                </>
              )}
            </tbody>
          </table>
        </div>
        <div>
          <div className="label mb">Results, last observed</div>
          <table className="table table--compact">
            <thead>
              <tr>
                <th>Search</th>
                <th className="r">Listed</th>
                <th className="r">Price</th>
                <th className="r">Multiple</th>
                <th className="r">Margin</th>
                <th>Seen</th>
              </tr>
            </thead>
            {buildSections(s.tiers, (t) => t.tier, craft.builds)
              .filter((sec) => sec.rows.length > 0)
              .map(({ build, rows }) => (
                <tbody key={build?.id ?? "craft"}>
                  {build && (
                    <tr className="tiers__group">
                      <td colSpan={SPREAD_COLUMNS}>
                        <span className="tiers__group-name">{build.name}</span>
                      </td>
                    </tr>
                  )}
                  {rows.map((t) => (
                    <SpreadTierRow key={t.tier.id} t={t} />
                  ))}
                </tbody>
              ))}
            {s.tiers.length === 0 && (
              <tbody>
                <tr>
                  <td colSpan={SPREAD_COLUMNS} className="dim">
                    No trade searches defined.
                  </td>
                </tr>
              </tbody>
            )}
          </table>
        </div>
      </div>
    </div>
  );
}

const SPREAD_COLUMNS = 6;

function SpreadTierRow({ t }: { t: TierSpread }) {
  return (
    <tr>
      <td>{t.tier.name}</td>
      <td className={`r num ${t.tier.listings ? stalenessClass(t.tier.listings.at) : ""}`}>
        {t.tier.listings ? (
          <span title={`Listings matched on ${shortDate(t.tier.listings.at)}`}>
            {formatListings(t.tier.listings)}
          </span>
        ) : (
          <span className="dim">—</span>
        )}
      </td>
      <td className="r">
        {t.priceDivine !== undefined ? (
          <MoneyText divine={t.priceDivine} />
        ) : (
          <span className="dim">—</span>
        )}
      </td>
      <td className="r">
        {t.multiple !== undefined ? (
          <span className={t.multiple >= 2 ? "gain" : t.multiple >= 1 ? "warn" : "loss"}>
            {t.multiple.toFixed(2)}×
          </span>
        ) : t.observedLeague ? (
          <span
            className="warn"
            title={`Observed in ${t.observedLeague}; re-check this search's price here before comparing`}
          >
            {t.observedLeague} · re-check
          </span>
        ) : (
          <span className="dim">—</span>
        )}
      </td>
      <td className="r">
        {t.marginDivine !== undefined ? (
          <MoneyText divine={t.marginDivine} signed tone="auto" />
        ) : (
          "—"
        )}
      </td>
      <td className={stalenessClass(t.observedAt)}>
        {t.observedAt ? shortDate(t.observedAt) : "never"}
      </td>
    </tr>
  );
}
