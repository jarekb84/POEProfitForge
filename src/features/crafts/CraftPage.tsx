// One craft: its heading, links and notes, over the tabs that hold the rest.

import { useMemo } from "react";
import { href, navigate } from "@/app/router";
import type { Batch, Item } from "@/domain/batch";
import type { Variant } from "@/domain/craft";
import { BatchLists } from "@/features/batches/BatchList";
import { createBatch, useBatchesForCraft } from "@/features/batches/batch.repo";
import { BuildsTab } from "@/features/builds/BuildsTab";
import { ModifiersTab } from "@/features/grading/ModifiersTab";
import { useItemsForCraft } from "@/features/items/item.repo";
import { LensBadge, SwitchBackButton } from "@/features/league/LeagueLens";
import { batchesByLeague, batchesInLeague, itemsInBatches } from "@/features/league/league";
import { useLeagueView } from "@/features/league/lens";
import { craftSections, planQuantities } from "@/features/prices/conversion";
import { PriceStrip } from "@/features/prices/PriceStrip";
import { useToolboxPage } from "@/features/prices/toolboxPage";
import { atAsking } from "@/features/repricing/slide";
import { usePriceNow } from "@/features/repricing/useSlide";

import { groupBy, type ProfitLine, summarize } from "@/features/summary/profit";
import { VariantsTab } from "@/features/variants/VariantsTab";
import { useVariants } from "@/features/variants/variant.repo";
import { IconTrash } from "@/ui/icons";
import { ConfirmButton, InlineText, NotesField } from "@/ui/inputs";
import { MoneyText } from "@/ui/money";
import { Empty, LeagueHeading, Panel, Tabs } from "@/ui/primitives";
import { deleteCraft, updateCraft, useCraft } from "./craft.repo";
import { LinksBar } from "./LinksBar";

type Tab = "batches" | "variants" | "modifiers" | "builds";
const TABS: Tab[] = ["batches", "variants", "modifiers", "builds"];
/** Tab slugs from before the rename, so old links and bookmarks still land. */
const RENAMED: Record<string, Tab> = { research: "modifiers", profit: "builds" };

export function CraftPage({
  craftId,
  tab,
  focus,
}: {
  craftId: string;
  tab?: string;
  /** What the tab opens and brings into view (a variant id on Variants). */
  focus?: string;
}) {
  const craft = useCraft(craftId);
  const variants = useVariants(craftId);
  const allBatches = useBatchesForCraft(craftId);
  const allItems = useItemsForCraft(craftId);
  const view = useLeagueView();
  const slug = tab && (RENAMED[tab] ?? tab);
  const active: Tab = TABS.includes(slug as Tab) ? (slug as Tab) : "batches";

  // Everything on the page is the viewed league's; the craft itself is knowledge.
  const batches = useMemo(
    () => (allBatches && view.viewing ? batchesInLeague(allBatches, view.viewing) : undefined),
    [allBatches, view.viewing],
  );
  const items = useMemo(
    () => (allItems && batches ? itemsInBatches(allItems, batches) : undefined),
    [allItems, batches],
  );
  const priceNow = usePriceNow();
  const byBatch = useMemo(
    () => groupBy(items ?? [], (i) => i.batchId, priceNow),
    [items, priceNow],
  );
  const variantById = useMemo(() => new Map((variants ?? []).map((v) => [v.id, v])), [variants]);
  // The toolbox lists what this craft's variants use, while the page is open.
  const toolbox = useMemo(() => {
    const live = (variants ?? []).filter((v) => !v.archived);
    return { sections: craftSections(live), quantities: planQuantities(live) };
  }, [variants]);
  useToolboxPage(toolbox);
  const lastLeague = useMemo(
    () => lastLeagueLine(allBatches ?? [], allItems ?? [], view.selected),
    [allBatches, allItems, view.selected],
  );

  if (!craft) return <Empty title="Craft not found" />;

  const selected = view.selected;
  // Batches start in the selected league only; elsewhere the control switches the lens back.
  const startBatch =
    selected && !view.differs
      ? async (variant: Variant) => {
          const b = await createBatch(craft.id, variant.id, selected);
          navigate({ view: "batch", batchId: b.id });
        }
      : undefined;

  const openCount = (batches ?? []).filter((b) => b.stage !== "done").length;

  return (
    <>
      <div className="row row--between" style={{ marginBottom: 6 }}>
        <div className="row" style={{ gap: 10 }}>
          <a href={href({ view: "crafts" })} className="subtle">
            Crafts
          </a>
          <span className="dim">/</span>
          <InlineText
            as="h1"
            value={craft.name}
            onCommit={(name) => updateCraft(craft.id, { name })}
            className="heading heading--xl"
          />
          <LensBadge />
        </div>
        <div className="row">
          <PriceStrip />
          <ConfirmButton
            className="btn btn--ghost btn--sm btn--danger"
            title="Delete this craft and everything in it"
            onConfirm={async () => {
              await deleteCraft(craft.id);
              navigate({ view: "crafts" });
            }}
            confirmText="Delete everything?"
          >
            <IconTrash />
          </ConfirmButton>
        </div>
      </div>
      <div className="stack mb" style={{ gap: 4 }}>
        <LinksBar
          kind="base"
          links={craft.links}
          onChange={(links) => updateCraft(craft.id, { links })}
        />
        <LinksBar
          kind="research"
          links={craft.links}
          onChange={(links) => updateCraft(craft.id, { links })}
        />
        <NotesField
          value={craft.notes}
          onCommit={(notes) => updateCraft(craft.id, { notes })}
          placeholder="What this craft taught you — weights, what sold, what to try next…"
        />
        {lastLeague && (
          <span className="subtle" style={{ fontSize: 12.5 }} title="Was this worth it before?">
            Last league — {lastLeague.league}: {lastLeague.line.items} items,{" "}
            <MoneyText divine={lastLeague.line.profit} signed tone="auto" />
            {lastLeague.line.items > 0 &&
              `, ${Math.round((lastLeague.line.sold / lastLeague.line.items) * 100)} % sold`}
          </span>
        )}
      </div>

      <Tabs<Tab>
        value={active}
        onChange={(t) => navigate({ view: "craft", craftId, tab: t })}
        tabs={[
          { id: "batches", label: "Batches", count: openCount },
          { id: "variants", label: "Variants", count: variants?.length },
          { id: "modifiers", label: "Modifiers", count: craft.desiredMods.length },
          {
            id: "builds",
            label: "Builds",
            count: craft.builds?.length || craft.outcomeTiers.length,
          },
        ]}
      />

      {active === "modifiers" && (
        <ModifiersTab craft={craft} variants={variants ?? []} items={items ?? []} focus={focus} />
      )}
      {active === "builds" && (
        <BuildsTab craft={craft} variants={variants ?? []} items={items ?? []} />
      )}

      {active === "variants" && (
        <VariantsTab
          craft={craft}
          variants={variants}
          batches={batches ?? []}
          byBatch={byBatch}
          focus={focus}
          onStartBatch={startBatch}
        />
      )}

      {active === "batches" && (
        <Panel flourish title="Batches">
          {variants && variants.length === 0 && (
            <Empty title="Define a variant first">
              <a href={href({ view: "craft", craftId, tab: "variants" })}>Add a variant</a> with a
              material plan, then start a batch against it.
            </Empty>
          )}
          {variants && variants.length > 0 && (
            <div className="row row--wrap mb" style={{ gap: 6 }}>
              {startBatch ? (
                <>
                  <span className="label">Start a batch:</span>
                  {variants.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      className="btn btn--sm"
                      onClick={() => startBatch(v)}
                    >
                      {v.name}
                    </button>
                  ))}
                </>
              ) : (
                <SwitchBackButton />
              )}
            </div>
          )}
          {batches && batches.length === 0 && view.viewing && !view.all && (
            <Empty title="Untried this league">
              No batches in {view.viewing} yet.
              {lastLeague && " The line above is how it went last time."}
            </Empty>
          )}
          {view.all ? (
            [...batchesByLeague(batches ?? [])].map(([league, bs]) => (
              <div key={league}>
                <LeagueHeading league={league} />
                <BatchLists batches={bs} variantById={variantById} byBatch={byBatch} />
              </div>
            ))
          ) : (
            <BatchLists batches={batches ?? []} variantById={variantById} byBatch={byBatch} />
          )}
        </Panel>
      )}
    </>
  );
}

/**
 * "Runes of Aldur: 12 items, +9.4 div, 84 % sold" — the most recent other
 * league this craft ran in, shown only while it has no batches in the
 * selected league. Answers "was this worth it before?" without the lens.
 */
function lastLeagueLine(
  batches: Batch[],
  items: Item[],
  selected: string | undefined,
): { league: string; line: ProfitLine } | undefined {
  if (!selected || batches.some((b) => b.league === selected)) return undefined;
  const first = [...batchesByLeague(batches)][0];
  if (!first) return undefined;
  const [league, bs] = first;
  return { league, line: summarize(itemsInBatches(items, bs), atAsking) };
}
