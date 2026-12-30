// The must-haves of the item being priced, placed on its own modifiers: what the search asks of each, on or off at a click.
import type { Item } from "@/domain/batch";
import type { MustHave } from "@/domain/market";
import { setMustHaves } from "@/features/items/item.repo";
import {
  chosenFor,
  leastShort,
  leastText,
  type Need,
  needsOf,
  placeNeeds,
  possibleNeeds,
} from "../mustHaves";
import type { BuildGuide } from "../usePriceGuide";

export interface MustHaves extends ReturnType<typeof placeNeeds> {
  isOn: (n: Need) => boolean;
  isPeeked: (n: Need) => boolean;
  toggle: (n: Need) => void;
}

/** By the build in view; a choice made here holds for all of `buildIds`. */
export function mustHavesOf(
  item: Item,
  guide: BuildGuide | undefined,
  buildIds: readonly string[],
  /** What the search pointed at asked for: outlined. */
  peek?: readonly Need[],
): MustHaves | undefined {
  const parsed = item.result;
  if (!parsed || !guide) return undefined;
  const { build, needs } = guide;
  const possible = possibleNeeds(parsed, build, needs);
  if (possible.length === 0) return undefined;
  const chosen = chosenFor(item, build.id);
  return {
    ...placeNeeds(parsed, possible),
    isOn: (n) => needs.some((m) => m.id === n.id),
    isPeeked: (n) => peek?.some((m) => m.id === n.id) ?? false,
    toggle: ({ id }) => {
      const on = needs.some((n) => n.id === id);
      const next = needs
        .filter((n) => n.id !== id)
        // Only a least taken from a search is kept as it was: the rest follow the item's own roll.
        .map((n): MustHave => chosen?.find((m) => m.id === n.id) ?? { id: n.id })
        .concat(on ? [] : { id });
      const usual = needsOf(parsed, build, undefined);
      // With several builds the usual is each one's own: only a kept choice is the same for all.
      const same =
        buildIds.length === 1 &&
        next.length === usual.length &&
        next.every((m) => m.min === undefined && usual.some((n) => n.id === m.id));
      void setMustHaves(item.id, buildIds, same ? undefined : next);
    },
  };
}

/** What a listing needs of this modifier to compete: lit while the search asks for it. */
export function MustHaveChips({ of, needs }: { of: MustHaves; needs: readonly Need[] }) {
  return (
    <span className="must">
      {needs.map((n) => {
        const on = of.isOn(n);
        return (
          <button
            key={n.id}
            type="button"
            className={`must__chip ${on ? "must__chip--on" : ""} ${of.isPeeked(n) ? "must__chip--peek" : ""}`}
            aria-pressed={on}
            aria-label={leastText(n)}
            title={`${n.ref}: it has ${n.value}. ${
              on
                ? "Compared only with listings that have at least this. Click to leave it out."
                : "Not asked for. Click to compare only with listings that have at least this."
            }`}
            onClick={() => of.toggle(n)}
          >
            {/* Two on one line: which is which. */}
            {needs.length > 1 ? leastText(n) : leastShort(n)}
          </button>
        );
      })}
    </span>
  );
}
