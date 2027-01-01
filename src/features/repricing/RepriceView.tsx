// The repricing pass: the unsold stock laid out like the merchant tabs, each item with the price to type next or a hold.
import { useMemo, useRef, useState } from "react";
import { href } from "@/app/router";
import type { Batch, Item } from "@/domain/batch";
import { itemActive } from "@/domain/item";
import { currentExpected } from "@/features/items/expected";
import { setExpectedPrice } from "@/features/items/item.repo";
import { usePriceCheck } from "@/features/items/usePriceCheck";
import { itemsByLeague } from "@/features/league/league";
import { useLatestSnapshot } from "@/features/prices/snapshot.repo";
import { ConfirmButton } from "@/ui/inputs";
import { CurrencyIcon, Empty, LeagueHeading } from "@/ui/primitives";
import { useGuarded, useToast } from "@/ui/toast";
import { useNow } from "@/ui/useNow";
import { useWidth } from "@/ui/useWidth";
import { VirtualList } from "@/ui/VirtualList";
import { cutsDue, repricePlan } from "./plan";
import { keepPrice, repriceAll, undoPass } from "./reprice.repo";
import { ShelfTile, type TileActions } from "./ShelfTile";
import { type ShelfRow, shelfRows } from "./shelf";
import { useSlide } from "./useSlide";

/** The narrowest a tile may be, and the space between two: what decides how many columns fit. */
const TILE = 148;
const GAP = 8;

export function RepriceView({
  items,
  batches,
  viewing,
  all,
  found,
  onOpen,
}: {
  items: Item[];
  batches: Batch[];
  viewing: string | undefined;
  /** Every league: a shelf each, at its own prices. */
  all: boolean;
  /** The item a paste landed on. */
  found?: string;
  onOpen: (item: Item) => void;
}) {
  const sections = useMemo(() => {
    const unsold = items.filter((i) => i.result && itemActive(i));
    if (!all) return viewing ? [[viewing, unsold] as const] : [];
    return [...itemsByLeague(unsold, batches)].filter(([, list]) => list.length > 0);
  }, [items, batches, viewing, all]);
  if (sections.every(([, list]) => list.length === 0))
    return <Empty title="Nothing waiting to sell" />;
  return sections.map(([league, list]) => (
    <div key={league}>
      {all && <LeagueHeading league={league} />}
      <Shelf league={league} items={list} batches={batches} found={found} onOpen={onOpen} />
    </div>
  ));
}

function Shelf({
  league,
  items,
  batches,
  found,
  onOpen,
}: {
  league: string;
  items: Item[];
  batches: Batch[];
  found?: string;
  onOpen: (item: Item) => void;
}) {
  const snapshot = useLatestSnapshot(league);
  const now = useNow();
  const plan = repricePlan(items, useSlide(), snapshot?.rates, now);
  const box = useRef<HTMLDivElement>(null);
  const tracks = Math.max(1, Math.floor((useWidth(box) + GAP) / (TILE + GAP)));
  const rows = useMemo(() => {
    const priced = [...plan.values()].map((p) => p.item);
    return shelfRows(priced, tracks, (i) => plan.get(i.id)?.filed ?? { amount: 0, currency: "" });
  }, [plan, tracks]);
  // The row a pasted item's tile is in, until it has been scrolled to.
  const [seen, setSeen] = useState<string>();
  const reveal = rows.find((r) => r.kind === "tiles" && r.tiles.some((t) => t?.id === found))?.key;

  const toast = useToast();
  const guarded = useGuarded();
  const check = usePriceCheck();
  const actions: TileActions = {
    onPrice: (item, price, typed) => {
      if (!snapshot) return toast.error("No price snapshot: refresh prices first.");
      void guarded(() => setExpectedPrice(item.id, price, snapshot));
      if (typed) check(item, price, snapshot.rates);
    },
    onKeep: (item) => void guarded(() => keepPrice(item.id)),
    onUndo: (item, done) => void guarded(() => undoPass([{ id: item.id, done }])),
    onOpen,
  };
  const kindOf = useMemo(() => {
    const kinds = new Map<string, string>();
    for (const r of rows)
      if (r.kind === "section") for (const i of r.items) kinds.set(i.id, r.name);
    return kinds;
  }, [rows]);

  const row = (r: ShelfRow) => {
    if (r.kind === "section") {
      const cuts = cutsDue(plan, r.items);
      const done = r.items.flatMap((i) => {
        const d = plan.get(i.id)?.done;
        return d ? [{ id: i.id, done: d }] : [];
      });
      return (
        <div className="shelf__section">
          <h3 className="heading">{r.name}</h3>
          <span className="subtle grow">
            {cuts.length > 0 ? `${cuts.length} to reprice` : "nothing to reprice"}{" "}
            <span className="dim">of {r.items.length}</span>
          </span>
          {done.length > 1 && (
            <ConfirmButton
              className="btn btn--ghost btn--sm"
              confirmText={`Undo ${done.length}?`}
              title="Take back every price changed or kept in the last ten minutes"
              onConfirm={() => guarded(() => undoPass(done))}
            >
              Undo {done.length}
            </ConfirmButton>
          )}
          {cuts.length > 1 && snapshot && (
            <button
              type="button"
              className="btn btn--sm"
              title="You set every suggested price in the game: record them all here at once"
              onClick={() => void guarded(() => repriceAll(cuts, snapshot))}
            >
              Set all {cuts.length}
            </button>
          )}
        </div>
      );
    }
    const grid = { gridTemplateColumns: `repeat(${tracks}, minmax(0, 1fr))`, columnGap: GAP };
    if (r.kind === "heads")
      return (
        <div className="shelf__line shelf__heads" style={grid}>
          {r.heads.map((h) => (
            <span key={h.key} className="shelf__head" style={{ gridColumn: `span ${h.span}` }}>
              {h.label} <CurrencyIcon currency={h.currency} size={16} />
            </span>
          ))}
        </div>
      );
    return (
      <div className="shelf__line" style={grid}>
        {r.tiles.map((item, i) => {
          const planned = item && plan.get(item.id);
          return planned ? (
            <ShelfTile
              key={item.id}
              planned={planned}
              kind={kindOf.get(item.id) ?? ""}
              now={now}
              found={item.id === found}
              actions={actions}
            />
          ) : (
            // biome-ignore lint/suspicious/noArrayIndexKey: an empty place is only its place
            <span key={i} />
          );
        })}
      </div>
    );
  };

  return (
    <div className="shelf" ref={box}>
      <Unpriced items={items} batches={batches} />
      <VirtualList
        items={rows}
        getKey={rowKey}
        estimateSize={73}
        gap={4}
        reveal={found === seen ? undefined : reveal}
        onRevealed={() => setSeen(found)}
        renderItem={row}
      />
    </div>
  );
}

const rowKey = (r: ShelfRow) => `${r.kind} ${r.key}`;

/** Finished items nobody priced yet: not on the shelf, a click from where they get their price. */
function Unpriced({ items, batches }: { items: Item[]; batches: Batch[] }) {
  const waiting = new Map<string, number>();
  for (const i of items)
    if (!currentExpected(i)) waiting.set(i.batchId, (waiting.get(i.batchId) ?? 0) + 1);
  if (waiting.size === 0) return null;
  return (
    <div className="subtle shelf__unpriced">
      No price yet:{" "}
      {[...waiting].map(([id, n], i) => (
        <span key={id}>
          {i > 0 && ", "}
          {n} in{" "}
          <a href={href({ view: "batch", batchId: id })}>
            Batch #{batches.find((b) => b.id === id)?.number ?? "?"}
          </a>
        </span>
      ))}
    </div>
  );
}
