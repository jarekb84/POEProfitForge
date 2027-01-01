// Every batch in the viewed league, whatever its craft: the open ones a click from the rail, closed on a tab.

import { useMemo } from "react";
import { href, navigate } from "@/app/router";
import type { Batch } from "@/domain/batch";
import { useCrafts } from "@/features/crafts/craft.repo";
import { useViewedData } from "@/features/league/lens";
import { PriceStrip } from "@/features/prices/PriceStrip";
import { usePriceNow } from "@/features/repricing/useSlide";
import { groupBy } from "@/features/summary/profit";
import { useAllVariants } from "@/features/variants/variant.repo";
import { Empty, PageTitle, Panel, Tabs } from "@/ui/primitives";
import { BatchList } from "./BatchList";

export type BatchesTab = "open" | "closed";

/**
 * Back to the batch in hand from anywhere, without finding its craft first.
 * Open batches (buying or crafting) are the default; closed ones are a tab
 * away. Newest first, each row naming its craft and variant.
 */
export function BatchesPage({ tab = "open" }: { tab?: BatchesTab }) {
  const { batches, items } = useViewedData();
  const crafts = useCrafts();
  const variants = useAllVariants();
  const craftById = useMemo(() => new Map((crafts ?? []).map((c) => [c.id, c])), [crafts]);
  const variantById = useMemo(() => new Map((variants ?? []).map((v) => [v.id, v])), [variants]);
  const priceNow = usePriceNow();
  const byBatch = useMemo(
    () => groupBy(items ?? [], (i) => i.batchId, priceNow),
    [items, priceNow],
  );
  const { open, closed } = useMemo(() => {
    const newest = [...(batches ?? [])].sort(byNewest);
    return {
      open: newest.filter((b) => b.stage !== "done"),
      closed: newest.filter((b) => b.stage === "done"),
    };
  }, [batches]);
  const shown = tab === "closed" ? closed : open;

  return (
    <>
      <PageTitle right={<PriceStrip />}>Batches</PageTitle>
      <Panel flourish>
        <Tabs<BatchesTab>
          value={tab}
          onChange={(t) => navigate({ view: "batches", tab: t })}
          tabs={[
            { id: "open", label: "Open", count: open.length },
            { id: "closed", label: "Closed", count: closed.length },
          ]}
        />
        {batches && shown.length === 0 && (
          <Empty title={tab === "open" ? "No open batches" : "No closed batches yet"}>
            {tab === "open" && (
              <>
                Start one from a variant under <a href={href({ view: "crafts" })}>Crafting</a>.
              </>
            )}
          </Empty>
        )}
        <BatchList
          batches={shown}
          variantById={variantById}
          byBatch={byBatch}
          showVariant
          craftById={craftById}
        />
      </Panel>
    </>
  );
}

const byNewest = (a: Batch, b: Batch) => b.createdAt.localeCompare(a.createdAt);
