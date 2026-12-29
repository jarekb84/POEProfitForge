// What a listing must have to count as the item's competition: the build's pairs to begin with, any other of its modifiers by a click.
import type { Item } from "@/domain/batch";
import type { ParsedItem } from "@/domain/item-text/types";
import type { MustHave } from "@/domain/market";
import { setMustHaves } from "@/features/items/item.repo";
import { MoneyText } from "@/ui/money";
import type { MarketView } from "./marketView";
import { leastText, needsOf, possibleNeeds } from "./mustHaves";
import type { BuildGuide } from "./usePriceGuide";

export function MustHaveRow({
  item,
  parsed,
  guide: { build, needs, plain },
}: {
  item: Item;
  parsed: ParsedItem;
  guide: BuildGuide;
}) {
  const possible = possibleNeeds(parsed, build, needs);
  if (possible.length === 0) return null;
  const chosen = item.mustHaves?.[build.id];
  const toggle = (id: string) => {
    const on = needs.some((n) => n.id === id);
    const next = needs
      .filter((n) => n.id !== id)
      // Only a least taken from a search is kept as it was: the rest follow the item's own roll.
      .map((n): MustHave => chosen?.find((m) => m.id === n.id) ?? { id: n.id })
      .concat(on ? [] : { id });
    const usual = needsOf(parsed, build, undefined);
    const same =
      next.length === usual.length &&
      next.every((m) => m.min === undefined && usual.some((n) => n.id === m.id));
    void setMustHaves(item.id, build.id, same ? undefined : next);
  };
  return (
    <div className="guide__build">
      <span
        className="guide__name subtle"
        title="Only listings with these are compared with it, and the check asks for them. More of them means fewer rivals and a higher price: pick what buyers search for, not all it has."
      >
        Must also have
      </span>
      <span className="row row--wrap guide__fill" style={{ gap: 4 }}>
        {possible.map((n) => {
          const on = needs.includes(n);
          return (
            <button
              key={n.id}
              type="button"
              className={`btn btn--sm ${on ? "" : "btn--ghost guide__off"}`}
              aria-pressed={on}
              title={`${n.ref}: it has ${n.value}`}
              onClick={() => toggle(n.id)}
            >
              {leastText(n)}
            </button>
          );
        })}
        {plain && <Without view={plain} />}
      </span>
    </div>
  );
}

/** What the added must-haves are worth, if anyone looks for them: the price without them. */
function Without({ view: { at, atMost } }: { view: MarketView }) {
  const divine = at?.divine ?? atMost?.divine;
  if (divine === undefined) return null;
  return (
    <span
      className="lrow__meta"
      title="What listings with this score ask when only the build's pairs are required. It is worth more than that only to a buyer who looks for the ones you added."
    >
      without the ones you added: {!at && "at most "}
      <MoneyText divine={divine} />
    </span>
  );
}
