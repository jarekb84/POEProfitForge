// The batch header's variant pill, which switches the batch to another variant of its craft.
import type { Batch, Item } from "@/domain/batch";
import type { Craft, Variant } from "@/domain/craft";
import { gradeItem, rulesVersion } from "@/features/grading/grade";
import { rulesFor } from "@/features/grading/rules";
import { useGradingWeights } from "@/features/grading/weights.repo";
import { useAllVariants } from "@/features/variants/variant.repo";
import { useModPool } from "@/knowledge/ready";
import { Pill } from "@/ui/primitives";
import { useToast } from "@/ui/toast";
import { VariantLabel } from "./BatchMeta";
import { setBatchVariant } from "./batch.repo";

/**
 * For a batch started under the wrong variant: pick the right one and the
 * batch and its items move. Items with a result are re-graded only when the
 * new variant's wish list differs. With no other variant, a plain label.
 */
export function VariantPicker({
  batch,
  craft,
  variant,
}: {
  batch: Batch;
  craft: Craft;
  variant: Variant;
}) {
  const variants = useAllVariants();
  const weights = useGradingWeights();
  const toast = useToast();
  // Re-grading places implicits against the base's mod pool: wait for it.
  const poolReady = useModPool();
  const options = (variants ?? []).filter(
    (v) => v.craftId === batch.craftId && (!v.archived || v.id === variant.id),
  );
  if (options.length < 2) return <VariantLabel name={variant.name} />;

  const move = async (id: string) => {
    const next = options.find((v) => v.id === id);
    if (!next || next.id === variant.id) return;
    const rules = rulesFor(craft, next);
    const sameList =
      rulesVersion(rulesFor(craft, variant), weights) === rulesVersion(rules, weights);
    const regrade = sameList
      ? undefined
      : (it: Item) => (it.result ? gradeItem(rules, it.result, weights) : undefined);
    const n = await setBatchVariant(batch.id, next.id, regrade);
    toast.notify(
      `Batch #${batch.number} now runs ${next.name}${n > 0 ? `; ${n} item${n === 1 ? "" : "s"} re-graded by its wish list` : ""}.`,
    );
  };

  return (
    <Pill
      tone="gold"
      title="Variant this batch runs. Started under the wrong one? Pick the right one: the batch and its items move, and what was recorded stays as it was."
    >
      <span className="dim" style={{ fontWeight: 400 }}>
        variant
      </span>
      <select
        className="pill__select"
        aria-label="Variant"
        value={variant.id}
        disabled={!poolReady}
        onChange={(e) => void move(e.target.value)}
      >
        {options.map((v) => (
          <option key={v.id} value={v.id}>
            {v.name}
          </option>
        ))}
      </select>
    </Pill>
  );
}
