import { useMemo } from "react";
import { href, navigate } from "@/app/router";
import type { Batch, Item, Variant } from "@/domain/entities";
import { BatchTimes, VariantLabel } from "@/features/batches/BatchMeta";
import { createBatch, deleteBatch, useBatchesForCraft } from "@/features/batches/batch.repo";
import { ResearchTab } from "@/features/grading/ResearchTab";
import { useItemsForCraft } from "@/features/items/item.repo";
import { LensBadge, SwitchBackButton } from "@/features/league/LeagueLens";
import { batchesByLeague, batchesInLeague, itemsInBatches } from "@/features/league/league";
import { useLeagueView } from "@/features/league/lens";
import { PriceStrip } from "@/features/prices/PriceStrip";
import { ProfitabilityTab } from "@/features/profitability/ProfitabilityTab";
import { groupBy, type ProfitLine, summarize } from "@/features/summary/profit";
import { AddVariantButton, VariantCard } from "@/features/variants/VariantCard";
import { createVariant, useVariants } from "@/features/variants/variant.repo";
import { IconTrash } from "@/ui/icons";
import { ConfirmButton, InlineText } from "@/ui/inputs";
import { MoneyText } from "@/ui/money";
import { Empty, LeagueHeading, ListRow, Panel, Pill, Tabs } from "@/ui/primitives";
import { deleteCraft, updateCraft, useCraft } from "./craft.repo";
import { LinksBar } from "./LinksBar";

type Tab = "batches" | "variants" | "research" | "profit";
const TABS: Tab[] = ["batches", "variants", "research", "profit"];

export function CraftPage({ craftId, tab }: { craftId: string; tab?: string }) {
  const craft = useCraft(craftId);
  const variants = useVariants(craftId);
  const allBatches = useBatchesForCraft(craftId);
  const allItems = useItemsForCraft(craftId);
  const view = useLeagueView();
  const active: Tab = TABS.includes(tab as Tab) ? (tab as Tab) : "batches";

  // Everything on the page is the viewed league's; the craft itself is knowledge.
  const batches = useMemo(
    () => (allBatches && view.viewing ? batchesInLeague(allBatches, view.viewing) : undefined),
    [allBatches, view.viewing],
  );
  const items = useMemo(
    () => (allItems && batches ? itemsInBatches(allItems, batches) : undefined),
    [allItems, batches],
  );
  const byBatch = useMemo(() => groupBy(items ?? [], (i) => i.batchId), [items]);
  const variantById = useMemo(() => new Map((variants ?? []).map((v) => [v.id, v])), [variants]);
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
          { id: "research", label: "Research & grading", count: craft.desiredMods.length },
          { id: "profit", label: "Still profitable?", count: craft.outcomeTiers.length },
        ]}
      />

      {active === "research" && <ResearchTab craft={craft} items={items ?? []} />}
      {active === "profit" && (
        <ProfitabilityTab craft={craft} variants={variants ?? []} items={items ?? []} />
      )}

      {active === "variants" && (
        <Panel flourish title="Variants">
          <div className="stack">
            {(variants ?? []).map((v) => (
              <VariantCard
                key={v.id}
                variant={v}
                onStartBatch={startBatch && (() => startBatch(v))}
                batchCount={(batches ?? []).filter((b) => b.variantId === v.id).length}
              />
            ))}
            {variants && variants.length === 0 && (
              <Empty title="No variants yet">
                A variant is one way of executing this craft: a material plan you apply per item.
              </Empty>
            )}
            <AddVariantButton onAdd={(name) => createVariant(craft.id, name)} />
          </div>
        </Panel>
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
  return { league, line: summarize(itemsInBatches(items, bs)) };
}

/** Open batches, then the closed ones under a "Closed" label. */
function BatchLists({
  batches,
  variantById,
  byBatch,
}: {
  batches: Batch[];
  variantById: Map<string, Variant>;
  byBatch: ReturnType<typeof groupBy<string>>;
}) {
  const open = batches.filter((b) => b.stage !== "done");
  const done = batches.filter((b) => b.stage === "done");
  return (
    <>
      <BatchList batches={open} variantById={variantById} byBatch={byBatch} />
      {done.length > 0 && (
        <>
          <div className="label" style={{ margin: "14px 0 6px" }}>
            Closed
          </div>
          <BatchList batches={done} variantById={variantById} byBatch={byBatch} />
        </>
      )}
    </>
  );
}

function BatchList({
  batches,
  variantById,
  byBatch,
}: {
  batches: Batch[];
  variantById: Map<string, Variant>;
  byBatch: ReturnType<typeof groupBy<string>>;
}) {
  if (batches.length === 0) return null;
  return (
    <div className="list">
      {batches.map((b) => {
        const p = byBatch.get(b.id);
        const stageTone =
          b.stage === "acquisition" ? "prefix" : b.stage === "crafting" ? "gold" : "muted";
        return (
          <ListRow
            key={b.id}
            onActivate={() => navigate({ view: "batch", batchId: b.id })}
            actions={
              <ConfirmButton
                className="btn btn--ghost btn--sm btn--icon btn--danger"
                title="Delete this batch and its items"
                confirmText="!"
                onConfirm={() => deleteBatch(b.id)}
              >
                <IconTrash />
              </ConfirmButton>
            }
          >
            <a
              className="lrow__title"
              href={href({ view: "batch", batchId: b.id })}
              style={{ color: "inherit" }}
            >
              Batch #{b.number}
              {b.label ? ` — ${b.label}` : ""}
            </a>
            <Pill tone={stageTone}>{b.stage}</Pill>
            <VariantLabel name={variantById.get(b.variantId)?.name} />
            <span className="lrow__meta">{p ? `${p.items} items · ${p.sold} sold` : "empty"}</span>
            <BatchTimes batch={b} />
            {p && p.cost > 0 && (
              <span className="lrow__meta">
                cost <MoneyText divine={p.cost} />
              </span>
            )}
            {p && p.sold > 0 && (
              <Pill tone={p.profit >= 0 ? "gain" : "loss"}>
                <MoneyText divine={p.profit} signed tone="none" />{" "}
                {p.profit >= 0 ? "Profit" : "Loss"}
              </Pill>
            )}
          </ListRow>
        );
      })}
    </div>
  );
}
