// An item's score for the build it was made for, on its row: the number a check compares it by.
import { useMemo } from "react";
import type { Item } from "@/domain/batch";
import { itemActive } from "@/domain/item";
import { useCrafts } from "@/features/crafts/craft.repo";
import { useAllVariants } from "@/features/variants/variant.repo";
import { useKnowledge } from "@/knowledge/ready";
import { Pill } from "@/ui/primitives";
import { weightedBuild } from "./points";
import { partsText, scoreItem } from "./score";

/** Nothing for a base, or once sold: weights change, and a sold item keeps the grade it sold with. */
export function ScorePill({ item }: { item: Item }) {
  const ready = useKnowledge();
  const craft = useCrafts()?.find((c) => c.id === item.craftId);
  const variant = useAllVariants()?.find((v) => v.id === item.variantId);
  const build = weightedBuild(craft, variant);
  const { result } = item;
  const active = itemActive(item);
  const scored = useMemo(
    () => (ready && active && build && result ? scoreItem(result, build) : undefined),
    [ready, active, build, result],
  );
  if (!build || !scored) return null;
  return (
    <Pill
      title={`Score for ${build.name}\n${partsText(scored.parts) || "None of its modifiers count"}`}
    >
      <span className="dim">score</span> {Math.round(scored.score)}
    </Pill>
  );
}
