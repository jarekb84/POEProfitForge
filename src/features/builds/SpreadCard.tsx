// One variant's "still profitable?" card: its cost now (left) against its searches, by build (right).
import { href } from "@/app/router";
import type { Craft } from "@/domain/craft";
import { ScoreBuckets } from "@/features/pricing/panels/ScoreBuckets";
import { isWeighted } from "@/features/pricing/points";
import { HitChanceInput, HitTarget, SimulationButtons } from "@/features/variants/HitEstimate";
import { hitSentence } from "@/features/variants/projectedCost";
import { BuildPill } from "@/features/variants/VariantCard";
import { IconPlus } from "@/ui/icons";
import { MoneyText } from "@/ui/money";
import { Pill } from "@/ui/primitives";
import { shortDate, stalenessClass } from "@/ui/time";
import { BuildModifiersButton } from "./BuildModifiersButton";
import { newBuildVariant } from "./openBuildVariant";
import { formatListings } from "./searchReading";
import type { CostLine, SpreadSection, TierSpread, VariantSpread } from "./spread";

const SPREAD_COLUMNS = 6;

export function SpreadCard({ craft, spread: s }: { craft: Craft; spread: VariantSpread }) {
  const best = s.tiers
    .filter((t) => t.multiple !== undefined)
    .sort((a, b) => (b.multiple ?? 0) - (a.multiple ?? 0))[0];
  return (
    <div className="inset">
      <div className="row row--between row--wrap mb">
        <div className="row">
          <span className="heading heading--md">{s.variant.name}</span>
          {s.build && <BuildPill name={s.build.name} />}
          {best?.multiple !== undefined && (
            <Pill
              tone={best.multiple >= 2 ? "gain" : best.multiple >= 1 ? "warn" : "loss"}
              title={[`Best search: ${best.tier.name}`, hitSentence(s.variant.hit)]
                .filter(Boolean)
                .join(" · ")}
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
          <CostTable s={s} />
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
            {s.sections.map((sec) => (
              <tbody key={sec.build?.id ?? "craft"}>
                {sec.build && <SectionHeading craft={craft} section={sec} card={s} />}
                {sec.tiers.map((t) => (
                  <SpreadTierRow key={t.tier.id} t={t} />
                ))}
                {sec.build && isWeighted(sec.build) && (
                  <ScoreBuckets craft={craft} build={sec.build} cost={against(sec)} />
                )}
                {sec.build && !isWeighted(sec.build) && sec.tiers.length === 0 && (
                  <tr>
                    <td colSpan={SPREAD_COLUMNS} className="dim">
                      No result searches yet.
                    </td>
                  </tr>
                )}
              </tbody>
            ))}
            {s.sections.length === 0 && (
              <tbody>
                <tr>
                  <td colSpan={SPREAD_COLUMNS} className="dim">
                    No trade searches defined.
                  </td>
                </tr>
              </tbody>
            )}
            {s.elsewhere.length > 0 && (
              <tbody>
                <tr>
                  <td colSpan={SPREAD_COLUMNS} className="dim" style={{ fontSize: 12 }}>
                    {s.elsewhere.map((b) => b.name).join(", ")} — priced by{" "}
                    {s.elsewhere.length === 1 ? "its" : "their"} own variant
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

function CostTable({ s }: { s: VariantSpread }) {
  const chance = s.variant.hit?.chance;
  return (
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
            {s.baseSource === "none"
              ? s.build
                ? "set a base estimate, or price the build's base search"
                : "set a base estimate on the variant"
              : s.baseSearch
                ? `${s.baseSource} “${s.baseSearch.name}”`
                : s.baseSource}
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
        <tr>
          <td>Chance of a hit</td>
          <td className="r">
            <span className="row" style={{ justifyContent: "flex-end" }}>
              <HitChanceInput variant={s.variant} />
            </span>
          </td>
          <td className="dim">
            {chance !== undefined
              ? `≈ ${(1 / chance).toFixed(1)} attempts per hit`
              : "empty: every attempt counts as a hit"}
          </td>
        </tr>
        <tr className="spread__hit">
          <td colSpan={2}>
            <HitTarget variant={s.variant} />
          </td>
          <td>
            <SimulationButtons variant={s.variant} />
          </td>
        </tr>
        {s.costPerHitDivine !== undefined && (
          <tr>
            <td>
              <b>Cost per hit</b>
            </td>
            <td className="r">
              <MoneyText divine={s.costPerHitDivine} size="lg" />
            </td>
            <td className="dim">search prices are weighed against this</td>
          </tr>
        )}
      </tbody>
    </table>
  );
}

/** Cost a section is weighed against: per hit when there is a chance. */
const against = (c: CostLine) => c.costPerHitDivine ?? c.costDivine;

/**
 * A build's heading in the spread: its name, how many play it, and — when
 * its own base search makes it cost something else than the card's total —
 * that cost, since its multiples are against it.
 */
function SectionHeading({
  craft,
  section: sec,
  card,
}: {
  craft: Craft;
  section: SpreadSection;
  card: VariantSpread;
}) {
  const build = sec.build;
  if (!build) return null;
  const differs = Math.abs(against(sec) - against(card)) > 1e-9;
  return (
    <tr className="tiers__group">
      <td colSpan={SPREAD_COLUMNS}>
        <span className="row row--between" style={{ gap: 10 }}>
          <span className="row row--wrap" style={{ gap: 10 }}>
            <span className="tiers__group-name">{build.name}</span>
            {build.characters && (
              <span className="subtle">{formatListings(build.characters)} characters</span>
            )}
            {differs && (
              <span
                className="subtle"
                title={`Base from ${sec.baseSource}; this build's multiples are against this cost`}
              >
                base {sec.baseDivine !== undefined ? <MoneyText divine={sec.baseDivine} /> : "?"} ·{" "}
                <MoneyText divine={against(sec)} />
                {sec.costPerHitDivine !== undefined ? " / hit" : " / item"}
              </span>
            )}
          </span>
          <span className="row tiers__group-actions" style={{ gap: 2, flex: "none" }}>
            {!card.build && (
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                title={`Copy “${card.variant.name}” into a variant crafting for ${build.name} only`}
                onClick={() => newBuildVariant(craft, build, card.variant)}
              >
                <IconPlus /> Own variant
              </button>
            )}
            <BuildModifiersButton craftId={craft.id} build={build} />
          </span>
        </span>
      </td>
    </tr>
  );
}

function SpreadTierRow({ t }: { t: TierSpread }) {
  return (
    <tr>
      <td>{t.tier.name}</td>
      <td className={`r num ${t.tier.listings ? stalenessClass(t.tier.listings.at) : ""}`}>
        {t.tier.listings ? (
          <span title={`Listings matched on ${shortDate(t.tier.listings.at)}`}>
            {formatListings(t.tier.listings)}
          </span>
        ) : null}
      </td>
      <td className="r">
        <MoneyText divine={t.priceDivine} />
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
        ) : null}
      </td>
      <td className="r">
        {t.marginDivine !== undefined ? (
          <MoneyText divine={t.marginDivine} signed tone="auto" />
        ) : null}
      </td>
      <td className={stalenessClass(t.observedAt)}>
        {t.observedAt ? shortDate(t.observedAt) : "never"}
      </td>
    </tr>
  );
}
