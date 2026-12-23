// A batch's labels as pills and meta text: its stage, its variant, and when it was created, started and closed.
import type { Batch, BatchStage } from "@/domain/batch";
import { Pill } from "@/ui/primitives";
import { relativeTime } from "@/ui/time";

const STAGE_TONE: Record<BatchStage, "prefix" | "gold" | "suffix" | "muted"> = {
  acquisition: "prefix",
  crafting: "gold",
  pricing: "suffix",
  done: "muted",
};

export function StagePill({ stage }: { stage: BatchStage }) {
  return <Pill tone={STAGE_TONE[stage]}>{stage}</Pill>;
}

/** "variant: Perfect regal" — the variant read as a label, not incidental text. */
export function VariantLabel({ name }: { name: string | undefined }) {
  return (
    <Pill tone="gold" title="Variant this batch runs">
      <span className="dim" style={{ fontWeight: 400 }}>
        variant
      </span>
      {name ?? "?"}
    </Pill>
  );
}

/** When the batch was created, started crafting, started pricing and closed — whichever have happened. */
export function BatchTimes({ batch }: { batch: Batch }) {
  const steps: Array<[string, string | undefined]> = [
    ["created", batch.createdAt],
    ["crafting", batch.craftingStartedAt],
    ["pricing", batch.pricingStartedAt],
    ["closed", batch.closedAt],
  ];
  return (
    <span className="lrow__meta">
      {steps
        .filter((s): s is [string, string] => s[1] !== undefined)
        .map(([label, at], i) => (
          <span key={label} title={new Date(at).toLocaleString()}>
            {i > 0 && <span className="dim"> · </span>}
            {label} {relativeTime(at)}
          </span>
        ))}
    </span>
  );
}
