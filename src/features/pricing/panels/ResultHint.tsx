// A word on what to do with a result next (hints.ts), beside its heading; the figures behind it are on the hover.
import type { Item } from "@/domain/batch";
import type { Craft, Variant } from "@/domain/craft";
import { itemTotalCost } from "@/domain/item";
import { columnAmountText, type Rates, rateOf } from "@/domain/money";
import { Pill } from "@/ui/primitives";
import { catalystTag, type Hint, hintFor } from "../hints";
import type { WeightedBuild } from "../score";
import { useOwnSales } from "../useOwnSales";

const SAYS: Record<Hint["is"], { text: string; tone: "gold" | "muted" }> = {
  weak: { text: "weak: sell it as it is", tone: "muted" },
  catalyst: { text: "worth a catalyst", tone: "gold" },
  divine: { text: "worth a divine", tone: "gold" },
};

export function ResultHint({
  item,
  craft,
  variant,
  build,
  rates,
}: {
  item: Item;
  craft: Craft;
  variant: Variant | undefined;
  build: WeightedBuild;
  rates: Rates | undefined;
}) {
  const sales = useOwnSales(craft, build);
  if (!item.result || !rates) return null;
  const cost = itemTotalCost(item);
  const planned = [...(variant?.situational ?? []), ...(variant?.standard ?? [])].flatMap((e) => {
    const tag = catalystTag(e.currency);
    const each = rateOf(rates, e.currency);
    return tag && each ? [{ tag, divine: each * e.qty, name: `${e.qty} ${e.currency}` }] : [];
  });
  const [catalyst] = planned;
  const hint = hintFor({ item: item.result, scale: build, sales, cost, catalyst });
  if (!hint) return null;
  const { text, tone } = SAYS[hint.is];
  return (
    <Pill tone={tone} title={why(hint, cost, catalyst)}>
      {text}
    </Pill>
  );
}

function why(
  { is, now, then = 0, points = 0, sales }: Hint,
  cost: number,
  catalyst: { divine: number; name: string } | undefined,
): string {
  const div = (n: number) => `${columnAmountText(n)} div`;
  const from = `A rough line through ${sales} of your sales of this kind in this league: at its score they go for about ${div(now)}`;
  if (is === "weak") return `${from}, less than the ${div(cost)} it has cost.`;
  const step =
    is === "catalyst"
      ? `${catalyst?.name} (${div(catalyst?.divine ?? 0)}) would add ${Math.round(points)} points`
      : `Its rolls are low where it counts: a divine adds ${Math.round(points)} points on average`;
  return `${from}. ${step}, which comes to about ${div(then)}.`;
}
