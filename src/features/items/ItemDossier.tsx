import { type ReactNode, useState } from "react";
import { newId } from "@/db/ids";
import type { Item } from "@/domain/batch";
import { itemActive, itemCostSnapshotId, itemProfit } from "@/domain/item";
import { type Money, toDivine } from "@/domain/money";
import type { PriceSnapshot } from "@/domain/snapshot";
import { useCraft } from "@/features/crafts/craft.repo";
import { rulesFor } from "@/features/grading/rules";
import { tagModifier } from "@/features/grading/tag.repo";
import { useGradingWeights } from "@/features/grading/weights.repo";
import { PriceGuidePanel } from "@/features/pricing/PriceGuidePanel";
import { weightedBuild } from "@/features/pricing/points";
import { useOwnForSale } from "@/features/pricing/useBuildMarkets";
import { basisOf, usePriceGuide } from "@/features/pricing/usePriceGuide";
import { useAllVariants } from "@/features/variants/variant.repo";
import { useKnowledge } from "@/knowledge/ready";
import { ConfirmButton } from "@/ui/inputs";
import { MoneyAsPaid, MoneyText } from "@/ui/money";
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
 * Everything known about one item, the same everywhere an item row expands:
 * the base as bought (and what it cost), the result with every modifier,
 * the materials applied with their frozen costs, and the sale. The grade is
 * read off the result's lines: build share and credit on every wanted one.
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
  /** The row above already shows the cost line: the asking price takes its place here. */
  costOnRow?: boolean;
}) {
  // A scrapped item's cost is a realized loss, not sunk-until-sold.
  const profit = itemProfit(item);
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
  const build = ready && itemActive(item) ? weightedBuild(craft, variant) : undefined;
  const [showGrade, setShowGrade] = useState(false);
  const byWeights = showGrade ? undefined : build;
  // A trade page was just kept: once it gives a suggestion, the price comes next.
  const [readId, setReadId] = useState<string>();
  const lead = guide?.builds[0];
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
  const ask = (price: Money) => {
    if (!guide) return;
    const basis = basisOf(guide, toDivine(price, guide.snapshot.rates));
    void guarded(() => setExpectedPrice(item.id, price, guide.snapshot, basis));
    onPriced?.();
  };
  const asking = !item.scrapped && (item.result || item.sale) && (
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
  );
  return (
    <div className="stack">
      <div className="row row--between row--wrap">
        <span className="row row--wrap" style={{ gap: 14 }}>
          {costOnRow ? (
            asking
          ) : (
            <span className="subtle" title="Base cost + materials = total, all frozen">
              <ItemCostLine item={item} bold />
            </span>
          )}
          {item.scrapped && profit !== undefined && (
            <span className="loss" title="Vendored for gold; the cost stays as a loss">
              scrapped {new Date(item.scrapped.at).toLocaleDateString()} ·{" "}
              <MoneyText divine={profit} at={itemCostSnapshotId(item)} signed tone="none" /> loss
            </span>
          )}
          {item.sale && (
            <>
              <span className="subtle">
                sold for <MoneyAsPaid money={item.sale.price} /> <span className="dim">=</span>{" "}
                <MoneyText divine={item.sale.price.divine} at={item.sale.price.snapshotId} />{" "}
                <span className="dim">on {new Date(item.sale.soldAt).toLocaleDateString()}</span>
              </span>
              {profit !== undefined && (
                <span className={profit >= 0 ? "gain" : "loss"}>
                  <MoneyText divine={profit} at={item.sale.price.snapshotId} signed tone="none" />{" "}
                  {profit >= 0 ? "profit" : "loss"}
                </span>
              )}
            </>
          )}
        </span>
        <span className="row" style={{ gap: 14 }}>
          {!costOnRow && asking}
          {actions && <span className="row">{actions}</span>}
        </span>
      </div>

      {guide && craft && (
        <PriceGuidePanel
          item={item}
          craft={craft}
          guide={guide}
          own={own}
          pricing={pricing}
          focusCheck={checkFirst}
          onUse={ask}
          onRead={setReadId}
        />
      )}

      {/* Even halves, with daylight between the history's credit and the result. */}
      <div className="grid-2 grid-2--even" style={{ columnGap: 48 }}>
        <div className="stack" style={{ gap: 6 }}>
          <div
            className="label"
            title="The base, then what each paste changed. Click a key for the whole capture."
          >
            History
          </div>
          <CaptureHistory
            item={item}
            rules={craft && rulesFor(craft, variant)}
            build={byWeights}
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
                <span className="dim">{new Date(item.acquiredAt).toLocaleString()}</span>
              </>
            }
          />
        </div>
        <div className="stack" style={{ gap: 6 }}>
          <div className="label row" style={{ gap: 8 }}>
            Result
            {item.resultCapturedAt && (
              <span className="dim" style={{ textTransform: "none", letterSpacing: 0 }}>
                {new Date(item.resultCapturedAt).toLocaleString()}
              </span>
            )}
            {captures > 1 && (
              <span
                className="dim"
                style={{ textTransform: "none", letterSpacing: 0 }}
                title="Re-pasted results; every earlier capture is in the history"
              >
                · capture {captures}
              </span>
            )}
            {build && item.grade && (
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                style={{ marginLeft: "auto" }}
                title={
                  showGrade
                    ? `Show what each modifier is worth to ${build.name}`
                    : "Show the wish list's classes and grade; tag a modifier there"
                }
                onClick={() => setShowGrade((g) => !g)}
              >
                {showGrade ? "Weights" : "Grade"}
              </button>
            )}
          </div>
          {item.result ? (
            <ItemDetail
              item={item.result}
              grade={item.grade}
              build={byWeights}
              craft={craft}
              onTag={
                craft
                  ? (mod, cls) => tagModifier(craft, variant, item, mod, cls, weights, newId)
                  : undefined
              }
            />
          ) : (
            <span className="dim">Not captured yet.</span>
          )}
          <MaterialsApplied item={item} removable={mode === "crafting"} />
        </div>
      </div>
    </div>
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
