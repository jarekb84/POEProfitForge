// The repricing pass: the unsold stock laid out like the merchant tabs, a shelf per kind, each item with the price to type next or a hold.
import { useMemo, useRef, useState } from "react";
import type { Batch, Item } from "@/domain/batch";
import { itemActive } from "@/domain/item";
import { currentExpected } from "@/features/items/expected";
import { setExpectedPrice } from "@/features/items/item.repo";
import { usePriceCheck } from "@/features/items/usePriceCheck";
import { itemsByLeague } from "@/features/league/league";
import { useLatestSnapshot } from "@/features/prices/snapshot.repo";
import { bucketBy } from "@/features/summary/profit";
import { ConfirmButton } from "@/ui/inputs";
import { CurrencyIcon, Empty, LeagueHeading } from "@/ui/primitives";
import { useGuarded, useToast } from "@/ui/toast";
import { useNow } from "@/ui/useNow";
import { useRemembered } from "@/ui/useRemembered";
import { useWidth } from "@/ui/useWidth";
import { VirtualList } from "@/ui/VirtualList";
import { KindTabs } from "./KindTabs";
import { NextRound } from "./NextRound";
import { planOf } from "./plan";
import { keepPrice, repriceAll, undoPass } from "./reprice.repo";
import { ShelfTile, type TileActions } from "./ShelfTile";
import { kindOf, perLine, roomFor, type ShelfRow, shelfColumns, shelfRows } from "./shelf";
import { Unpriced } from "./Unpriced";
import { useRounds } from "./useRounds";

/** The narrowest and widest a tile gets, and the space between two: what decides how many columns fit. */
const TILE = { min: 126, max: 190 };
const GAP = 6;
const NO_ITEMS: Item[] = [];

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
  const rounds = useRounds(league);
  // biome-ignore lint/correctness/useExhaustiveDependencies: of the rounds, only what they cut and when
  const plan = useMemo(() => planOf(items, rounds, now), [items, rounds.now, now]);
  const box = useRef<HTMLDivElement>(null);
  const width = useWidth(box);
  // None until the width is known: the shelf is laid out once.
  const fit = width > 0 ? Math.max(1, Math.floor((width + GAP) / (TILE.min + GAP))) : 0;
  const kinds = useMemo(() => {
    const byKind = bucketBy(
      [...plan.values()].map((p) => p.item),
      kindOf,
    );
    // The fullest first, as that tab is opened first; by name among equals, so none trade places.
    return [...byKind].sort(([a, x], [b, y]) => y.length - x.length || a.localeCompare(b));
  }, [plan]);
  const [picked, setPicked] = useRemembered(`reprice.kind ${league}`, "");
  // A paste opens the tab its item is on, until another is clicked.
  const [pasted, setPasted] = useState(() => items.find((i) => i.id === found));
  const wanted = pasted ? kindOf(pasted) : picked;
  const [kind, open] = kinds.find(([name]) => name === wanted) ?? kinds[0] ?? ["", NO_ITEMS];
  const columns = useMemo(
    () =>
      fit > 0
        ? shelfColumns(
            open,
            (i) => plan.get(i.id)?.filed ?? { amount: 0, currency: "" },
            roomFor(fit),
          )
        : [],
    [open, plan, fit],
  );
  const rows = useMemo(() => (fit > 0 ? shelfRows(columns, fit) : []), [columns, fit]);
  // The row a pasted item's tile is in, until it has been scrolled to.
  const [seen, setSeen] = useState<string>();
  const reveal = rows.find((r) => r.kind === "tiles" && r.tiles.some((t) => t?.id === found))?.key;

  const toast = useToast();
  const guarded = useGuarded();
  const check = usePriceCheck();
  const noPrices = () => toast.error("No price snapshot: refresh prices first.");
  /** Writes what a click says, as part of the round in hand. */
  const act = (write: () => unknown) => {
    rounds.touch();
    void guarded(write);
  };
  const actions: TileActions = {
    onCut: (cut) => (snapshot ? act(() => repriceAll([cut], snapshot)) : noPrices()),
    onPrice: (item, price) => {
      if (!snapshot) return noPrices();
      act(() => setExpectedPrice(item.id, price, snapshot));
      check(item, price, snapshot.rates);
    },
    onKeep: (item) => act(() => keepPrice(item.id)),
    onUndo: (item, done) => act(() => undoPass([{ id: item.id, done }])),
    onOpen,
  };
  const cutsOf = (list: readonly Item[]) => list.flatMap((i) => plan.get(i.id)?.cut ?? []);
  const cuts = cutsOf(open);
  const done = open.flatMap((i) => {
    const d = plan.get(i.id)?.done;
    return d ? [{ id: i.id, done: d }] : [];
  });

  const row = (r: ShelfRow) => {
    const grid = {
      gridTemplateColumns: `repeat(${perLine(columns.length, fit)}, minmax(0, ${TILE.max}px))`,
      columnGap: GAP,
    };
    if (r.kind === "heads")
      return (
        <div className="shelf__line shelf__heads" style={grid}>
          {r.heads.map((h) => (
            <span key={h.key} className="shelf__head">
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
              kind={kind}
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
    <>
      <Unpriced items={items.filter((i) => !currentExpected(i))} batches={batches} />
      {kinds.length > 0 && <NextRound rounds={rounds} />}
      {kinds.length > 0 && (
        <KindTabs
          kinds={kinds.map(([name, list]) => ({
            name,
            due: cutsOf(list).length,
            items: list.length,
          }))}
          open={kind}
          onOpen={(name) => {
            setPasted(undefined);
            setPicked(name);
          }}
          actions={
            <>
              {done.length > 1 && (
                <ConfirmButton
                  className="btn btn--ghost btn--sm"
                  confirmText={`Undo ${done.length}?`}
                  title="Take back every price changed or kept here in the last ten minutes"
                  onConfirm={() => act(() => undoPass(done))}
                >
                  Undo {done.length}
                </ConfirmButton>
              )}
              {cuts.length > 1 && snapshot && (
                <button
                  type="button"
                  className="btn btn--sm"
                  title="You set every suggested price in the game: record them all here at once"
                  onClick={() => act(() => repriceAll(cuts, snapshot))}
                >
                  Set all {cuts.length}
                </button>
              )}
            </>
          }
        />
      )}
      <div className="shelf" hidden={kinds.length === 0}>
        <div ref={box}>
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
      </div>
    </>
  );
}

const rowKey = (r: ShelfRow) => `${r.kind} ${r.key}`;
