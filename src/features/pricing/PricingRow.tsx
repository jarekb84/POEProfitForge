// One item in the pricing stage: its scores and what they suggest at rest, the whole dossier open.
import type { Item } from "@/domain/batch";
import { GradePill } from "@/features/grading/GradeView";
import { ItemCostLine } from "@/features/items/ItemCost";
import { ItemDossier, ScrapButton } from "@/features/items/ItemDossier";
import { ItemTitle, TierQualityPill } from "@/features/items/ItemView";
import { OutcomePill } from "@/features/items/OutcomePill";
import { MoneyText } from "@/ui/money";
import { ListRow, Pill } from "@/ui/primitives";
import type { BuildGuide } from "./usePriceGuide";

export function PricingRow({
  item,
  builds,
  open,
  onToggle,
  focus,
  onFocused,
  onPriced,
}: {
  item: Item;
  builds: BuildGuide[];
  open: boolean;
  onToggle: () => void;
  /** Just opened to be priced: the cursor goes where the next thing is typed. */
  focus: boolean;
  onFocused: () => void;
  onPriced: () => void;
}) {
  const shown = item.result ?? item.base;
  return (
    <ListRow
      open={open}
      onToggle={onToggle}
      id={`item-${item.id}`}
      detail={
        <ItemDossier
          item={item}
          pricing
          focus={focus ? "projected" : undefined}
          onFocused={onFocused}
          onPriced={onPriced}
          actions={<ScrapButton itemId={item.id} />}
        />
      }
    >
      <ItemTitle item={shown} />
      <GradePill grade={item.grade} />
      {item.result && <TierQualityPill item={item.result} />}
      {builds.map((b) => (
        <span key={b.build.id} className="lrow__meta" title={`Score for ${b.build.name}`}>
          {b.build.name} <Pill tone="gold">{b.score}</Pill>
          {b.step > 0 && ` +${b.step}`}
          {b.suggestion && (
            <>
              {" "}
              · ask <MoneyText divine={b.suggestion.divine} />
            </>
          )}
        </span>
      ))}
      <span className="lrow__meta craft-cost" title="Base cost + crafting cost">
        <ItemCostLine item={item} />
        <OutcomePill item={item} />
      </span>
    </ListRow>
  );
}
