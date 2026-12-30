import { type ReactNode, useMemo, useState } from "react";
import { newId } from "@/db/ids";
import type { Item } from "@/domain/batch";
import { itemActive, itemCostSnapshotId, itemProfit } from "@/domain/item";
import { type Money, toDivine } from "@/domain/money";
import type { PriceSnapshot } from "@/domain/snapshot";
import { useCraft } from "@/features/crafts/craft.repo";
import { rulesFor } from "@/features/grading/rules";
import { tagModifier } from "@/features/grading/tag.repo";
import { useGradingWeights } from "@/features/grading/weights.repo";
import { mustHavesOf } from "@/features/pricing/MustHaveChips";
import { PriceGuidePanel } from "@/features/pricing/PriceGuidePanel";
import { weightedBuild } from "@/features/pricing/points";
import { ResultHint } from "@/features/pricing/ResultHint";
import { useOwnForSale } from "@/features/pricing/useBuildMarkets";
import {
  type BuildGuide,
  basisOf,
  inView,
  leadOf,
  usePriceGuide,
} from "@/features/pricing/usePriceGuide";
import { useAllVariants } from "@/features/variants/variant.repo";
import { useModValues } from "@/features/worth/useModValues";
import { useKnowledge } from "@/knowledge/ready";
import { ConfirmButton } from "@/ui/inputs";
import { MoneyAsPaid, MoneyText } from "@/ui/money";
import { shortMoment } from "@/ui/time";
import { useGuarded } from "@/ui/toast";
import { CaptureHistory } from "./CaptureHistory";
import { ExpectedPriceField } from "./ExpectedPriceField";
import { currentExpected } from "./expected";
import { ItemCostLine } from "./ItemCost";
import { ItemDetail } from "./ItemDetail";
import { removeCapture, scrapItem, setExpectedPrice } from "./item.repo";
import { MaterialsApplied } from "./MaterialsApplied";
import { PriceCell } from "./PriceCell";

/**
 * Everything known about one item, the same everywhere an item row expands.
 * On the left its story: the base as bought (and what it cost), what each
 * capture changed, the materials applied with their frozen costs. On the
 * right the result, each modifier with its grade, its weight and what the
 * search asks of it, and under it the price that search leads to.
 * Read-only except in `crafting` mode, where the purchase price is editable
 * and a material application or a capture can be removed.
 */
export function ItemDossier({
  item,
  mode = "readonly",
  snapshot,
  actions,
  focus,
  onFocused = noop,
  onPriced,
  pricing = false,
  costOnRow = false,
}: {
  item: Item;
  mode?: "readonly" | "crafting";
  /** Crafting mode: the snapshot purchase-price edits freeze against. */
  snapshot?: PriceSnapshot;
  /** Extra controls for the header row (remove item, undo sale, open batch…). */
  actions?: ReactNode;
  /**
   * Put the cursor in a field: the purchase price (crafting mode, a base
   * just added mid-craft) or the projected price (a row opened to be priced).
   */
  focus?: "price" | "projected";
  onFocused?: () => void;
  /** Enter or Tab in the projected price: done with this one, on to the next. */
  onPriced?: () => void;
  /** Opened to be priced: the suggestion is filled in, one Enter from being the price. */
  pricing?: boolean;
  /** The row above already shows the cost line. */
  costOnRow?: boolean;
}) {
  const captures = (item.resultHistory?.length ?? 0) + (item.result ? 1 : 0);
  // The wish list, so the history can flag wanted modifiers on the base too.
  const craft = useCraft(item.craftId);
  const variant = useAllVariants()?.find((v) => v.id === item.variantId);
  const weights = useGradingWeights();
  const own = useOwnForSale();
  const guide = usePriceGuide(item, craft, own);
  const guarded = useGuarded();
  // Points only while it can still be priced: a sold item keeps the grade it sold with.
  const ready = useKnowledge();
  // One build at a time: the points, the must-haves and the rivals are its.
  const [picked, setPicked] = useState<string>();
  const shown = guide && inView(guide.builds, picked, currentExpected(item)?.basis);
  const build =
    ready && itemActive(item) ? (shown?.build ?? weightedBuild(craft, variant)) : undefined;
  const rules = useMemo(() => craft && rulesFor(craft, variant), [craft, variant]);
  const values = useModValues({
    craft,
    build,
    desired: rules?.desiredMods,
    // A white base's name has its quality in it ("Exceptional ..."): the result says the base itself.
    base: (item.result ?? item.base).baseType,
    grading: weights,
  });
  // A trade page was just kept: once it gives a suggestion, the price comes next.
  const [readId, setReadId] = useState<string>();
  const lead = guide && leadOf(guide.builds);
  const justRead =
    guide?.builds.some((b) => b.suggestion && b.pages.some((p) => p.id === readId)) ?? false;
  const toPrice = focus === "projected" && craft !== undefined;
  const checkFirst =
    toPrice &&
    pricing &&
    lead !== undefined &&
    lead.score > 0 &&
    !lead.suggestion &&
    !currentExpected(item);
  const ask = (price: Money, of?: BuildGuide) => {
    if (!guide) return;
    const basis = basisOf(guide, toDivine(price, guide.snapshot.rates), of);
    void guarded(() => setExpectedPrice(item.id, price, guide.snapshot, basis));
    onPriced?.();
  };
  const { result } = item;
  return (
    <div className="stack dossier-box">
      {(!costOnRow || item.scrapped || item.sale) && (
        <div className="row row--wrap" style={{ gap: 14 }}>
          {!costOnRow && (
            <span className="subtle" title="Base cost + materials = total, all frozen">
              <ItemCostLine item={item} bold />
            </span>
          )}
          <Outcome item={item} />
        </div>
      )}

      {/* The story on the left, slimmer; what the item is and what it could fetch on the right. */}
      <div className="dossier">
        <div className="stack" style={{ gap: 6 }}>
          <div
            className="label"
            title="The base, then what each paste changed. Click a key for the whole capture."
          >
            History
          </div>
          <CaptureHistory
            item={item}
            rules={rules}
            build={build}
            onRemove={
              mode === "crafting" ? (capturedAt) => removeCapture(item.id, capturedAt) : undefined
            }
            baseHeader={
              <>
                {mode === "crafting" && snapshot ? (
                  <PriceCell
                    item={item}
                    snapshot={snapshot}
                    autoFocus={focus === "price"}
                    onFocused={onFocused}
                  />
                ) : item.basePrice ? (
                  <MoneyAsPaid money={item.basePrice} />
                ) : (
                  <span className="dim">no price</span>
                )}
                <span className="dim">{shortMoment(item.acquiredAt)}</span>
              </>
            }
          />
          <MaterialsApplied item={item} removable={mode === "crafting"} />
        </div>
        <div className="stack" style={{ gap: 6 }}>
          <div className="label row" style={{ gap: 8 }}>
            Result
            {item.resultCapturedAt && (
              <span
                className="dim dossier__when"
                title={
                  captures > 1
                    ? "Re-pasted results; every earlier capture is in the history"
                    : undefined
                }
              >
                {shortMoment(item.resultCapturedAt)}
                {captures > 1 && ` · capture ${captures}`}
              </span>
            )}
            {build && guide && guide.builds.length > 1 && (
              <span
                className="dossier__when"
                title="Whose weights and must-haves these are. Click another build below for its own."
              >
                weighed for {build.name}
              </span>
            )}
            {build && craft && (
              <ResultHint
                item={item}
                craft={craft}
                variant={variant}
                build={build}
                rates={guide?.snapshot.rates}
              />
            )}
            {actions && <span className="row dossier__actions">{actions}</span>}
          </div>
          {result ? (
            <ItemDetail
              item={result}
              grade={item.grade}
              build={build}
              craft={craft}
              values={values}
              must={mustHavesOf(item, shown, guide?.builds.map((b) => b.build.id) ?? [])}
              onTag={
                craft
                  ? (mod, cls) => tagModifier(craft, variant, item, mod, cls, weights, newId)
                  : undefined
              }
            />
          ) : (
            <span className="dim">Not captured yet.</span>
          )}
          {!item.scrapped && (result || item.sale) && (
            <div className="row row--wrap dossier__price">
              <ExpectedPriceField
                item={item}
                onDone={onPriced}
                autoFocus={(toPrice && !checkFirst) || justRead}
                onFocused={() => {
                  setReadId(undefined);
                  onFocused();
                }}
                suggested={pricing ? lead?.suggestion?.price : undefined}
                basisOf={(divine) => basisOf(guide, divine)}
              />
            </div>
          )}
          {guide && craft && (
            <PriceGuidePanel
              item={item}
              craft={craft}
              guide={guide}
              own={own}
              shown={shown}
              onShow={setPicked}
              pricing={pricing}
              focusCheck={checkFirst}
              onUse={ask}
              onRead={(pageId, buildId) => {
                setReadId(pageId);
                setPicked(buildId);
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}

/** How it left stock: scrapped at a loss, or sold, as paid and as it was worth then. */
function Outcome({ item }: { item: Item }) {
  // A scrapped item's cost is a realized loss, not sunk-until-sold.
  const profit = itemProfit(item);
  if (item.scrapped && profit !== undefined)
    return (
      <span className="loss" title="Vendored for gold; the cost stays as a loss">
        scrapped {new Date(item.scrapped.at).toLocaleDateString()} ·{" "}
        <MoneyText divine={profit} at={itemCostSnapshotId(item)} signed tone="none" /> loss
      </span>
    );
  if (!item.sale) return null;
  const { price, soldAt } = item.sale;
  return (
    <>
      <span className="subtle">
        sold for <MoneyAsPaid money={price} /> <span className="dim">=</span>{" "}
        <MoneyText divine={price.divine} at={price.snapshotId} />{" "}
        <span className="dim">on {new Date(soldAt).toLocaleDateString()}</span>
      </span>
      {profit !== undefined && (
        <span className={profit >= 0 ? "gain" : "loss"}>
          <MoneyText divine={profit} at={price.snapshotId} signed tone="none" />{" "}
          {profit >= 0 ? "profit" : "loss"}
        </span>
      )}
    </>
  );
}

const noop = () => {};

/**
 * Vendor it for gold: out of the crafting and selling lists, costs kept as a
 * loss. Two clicks, reversible — unlike Remove, which deletes the spend.
 */
export function ScrapButton({ itemId, onScrapped }: { itemId: string; onScrapped?: () => void }) {
  return (
    <ConfirmButton
      className="btn btn--ghost btn--sm"
      title="Scrap: vendored for gold. Its cost stays in the batch as a loss; it leaves the lists. Reversible."
      confirmText="Scrap?"
      onConfirm={async () => {
        await scrapItem(itemId);
        onScrapped?.();
      }}
    >
      Scrap
    </ConfirmButton>
  );
}
