// A craft's Modifiers tab: what modifiers are worth, then the wish lists that grade its results.
import { useEffect, useMemo, useState } from "react";
import type { Item } from "@/domain/batch";
import type { Craft, Variant } from "@/domain/craft";
import { updateBuild } from "@/features/builds/build.repo";
import { updateCraft } from "@/features/crafts/craft.repo";
import { setGrade } from "@/features/items/item.repo";
import { WorthPanel } from "@/features/worth/WorthPanel";
import { IconPlus } from "@/ui/icons";
import { useToast } from "@/ui/toast";
import { GradingPanels } from "./GradingPanels";
import { gradeItem } from "./grade";
import { rulesFor, toRegrade, wishListFor, wishLists } from "./rules";
import { WishListPanel } from "./WishListPanel";
import { useGradingWeights } from "./weights.repo";
import { createBuildWishList, dropBuildWishList } from "./wishlist.repo";

const keyOf = (buildId: string | undefined) => buildId ?? "craft";

/**
 * The wish lists that grade this craft's results. Usually one — the craft's
 * — laid out as it always was. A build may keep its own (started from its
 * heading on Builds, or here); then each list is a panel that folds, naming
 * the variants it grades.
 */
export function ModifiersTab({
  craft,
  variants,
  items,
  focus,
}: {
  craft: Craft;
  variants: Variant[];
  items: Item[];
  /** A build id: open its list and bring it into view. */
  focus?: string;
}) {
  const toast = useToast();
  const weights = useGradingWeights();
  const lists = wishLists(craft);
  const several = lists.length > 1;
  const [open, setOpen] = useState(() => new Set([focus ?? "craft"]));
  useEffect(() => {
    if (!focus) return;
    setOpen((o) => new Set(o).add(focus));
    document.getElementById(`wishlist-${focus}`)?.scrollIntoView({ block: "start" });
  }, [focus]);

  // Each item is graded by its variant's wish list.
  const variantById = useMemo(() => new Map(variants.map((v) => [v.id, v])), [variants]);
  const byList = useMemo(() => {
    const m = new Map<string, { items: Item[]; stale: Item[] }>();
    for (const it of items) {
      const v = variantById.get(it.variantId);
      const k = keyOf(wishListFor(craft, v).buildId);
      const entry = m.get(k) ?? { items: [], stale: [] };
      entry.items.push(it);
      if (toRegrade(craft, v, it, weights)) entry.stale.push(it);
      m.set(k, entry);
    }
    return m;
  }, [items, variantById, craft, weights]);

  const regrade = async (stale: Item[]) => {
    let n = 0;
    for (const it of stale) {
      if (!it.result) continue;
      await setGrade(
        it.id,
        gradeItem(rulesFor(craft, variantById.get(it.variantId)), it.result, weights),
      );
      n++;
    }
    toast.notify(`Re-graded ${n} item${n === 1 ? "" : "s"}.`);
  };

  const listless = (craft.builds ?? []).filter((b) => !b.desiredMods);
  const giveList = async (buildId: string) => {
    await createBuildWishList(craft.id, buildId);
    setOpen((o) => new Set(o).add(buildId));
  };

  return (
    <>
      <WorthPanel craft={craft} items={items} focus={focus} />
      {lists.map((list) => {
        const k = keyOf(list.buildId);
        const build = craft.builds?.find((b) => b.id === list.buildId);
        const mine = byList.get(k);
        return (
          <div key={k} id={`wishlist-${k}`}>
            <WishListPanel
              craftId={craft.id}
              list={list}
              items={mine?.items.length ? mine.items : items}
              staleCount={mine?.stale.length ?? 0}
              onRegrade={() => regrade(mine?.stale ?? [])}
              usedBy={variants.filter((v) => keyOf(wishListFor(craft, v).buildId) === k)}
              links={build ? (build.links ?? []) : craft.links}
              onLinks={(links) =>
                build
                  ? updateBuild(craft.id, build.id, (b) => ({ ...b, links }))
                  : updateCraft(craft.id, { links })
              }
              folding={
                several
                  ? {
                      open: open.has(k),
                      onToggle: () =>
                        setOpen((o) => {
                          const n = new Set(o);
                          if (!n.delete(k)) n.add(k);
                          return n;
                        }),
                    }
                  : undefined
              }
              onDrop={build ? () => dropBuildWishList(craft.id, build.id) : undefined}
            />
          </div>
        );
      })}
      {listless.length > 0 && (
        <div className="row row--wrap mb subtle" style={{ gap: 6, marginTop: -6 }}>
          <span title="A build whose results are judged differently gets a list of its own, starting as a copy of the craft's">
            Own modifiers for
          </span>
          {listless.map((b) => (
            <button
              key={b.id}
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => giveList(b.id)}
            >
              <IconPlus /> {b.name}
            </button>
          ))}
        </div>
      )}
      <GradingPanels craft={craft} lists={lists} initialList={focus} />
    </>
  );
}
