// The currency exchange tool, whole: rates, what to buy and in which currency, the buy order. On its page and in the toolbox's drawer.
import { useEffect } from "react";
import { anchorsOf, type CurrencyName, DIVINE } from "@/domain/money";
import { CurrencySearch } from "@/features/prices/CurrencySearch";
import { useLatestSnapshot } from "@/features/prices/snapshot.repo";
import { CurrencyIcon, Panel } from "@/ui/primitives";
import { ComparePanel } from "./ComparePanel";
import { payColumns } from "./columns";
import {
  type ExchangeState,
  type OrderText,
  PAYERS,
  useExchangeState,
  withItem,
} from "./exchangeState";
import { OrderPanel } from "./OrderPanel";
import { RatesPanel } from "./RatesPanel";
import { amountOf, compareCosts, type Lot, type Spot } from "./ratio";
import { usePairHistory } from "./usePairHistory";

/**
 * Top to bottom, the order the decision is made in: what a divine buys now,
 * what is being bought and which currency buys it cheapest, then the order
 * to put up in that currency. `pick` (from a toolbox row) makes that the item.
 */
export function ExchangeTool({ league, pick }: { league: string; pick?: CurrencyName }) {
  const [state, update] = useExchangeState(league);
  const snapshot = useLatestSnapshot(league);
  const market = anchorsOf(snapshot?.rates);
  const exPerDiv = amountOf(state.exPerDiv) ?? market.exPerDiv;
  const chaosPerDiv = amountOf(state.chaosPerDiv) ?? market.chaosPerDiv;
  const spot: Spot | undefined = exPerDiv && chaosPerDiv ? { exPerDiv, chaosPerDiv } : undefined;
  const change = (next: Partial<ExchangeState>) => update((s) => ({ ...s, ...next }));

  // biome-ignore lint/correctness/useExhaustiveDependencies: only a new pick switches the item
  useEffect(() => {
    if (pick && pick !== state.item) update((s) => withItem(s, pick));
  }, [pick]);

  const item = state.item;
  const pairs = usePairHistory(league, item);
  const columns = item
    ? payColumns({ item, payers: PAYERS, typed: state.orders[item], pairs, rates: snapshot?.rates })
    : [];
  const cheapest = spot
    ? [
        ...compareCosts(
          columns.map((c) => ({ currency: c.payer, each: c.each })),
          DIVINE,
          spot,
        ),
      ].find(([, r]) => r.cheapest)?.[0]
    : undefined;
  const chosen = columns.some((c) => c.payer === state.payWith) ? state.payWith : cheapest;
  const setOrder = (payer: CurrencyName, order: Partial<OrderText>) =>
    item &&
    update((s) => {
      const forItem = s.orders[item] ?? {};
      const prev = forItem[payer] ?? { want: "", have: "" };
      return {
        ...s,
        orders: { ...s.orders, [item]: { ...forItem, [payer]: { ...prev, ...order } } },
      };
    });

  return (
    <div className="stack xtool">
      <RatesPanel league={league} state={state} market={market} spot={spot} onChange={change} />
      <Panel
        title="Buying"
        right={
          <span className="row row--wrap" style={{ gap: 6 }}>
            {state.recent
              .filter((c) => c !== item)
              .slice(0, 5)
              .map((c) => (
                <button
                  key={c}
                  type="button"
                  className="btn btn--ghost btn--sm"
                  title={`Buy ${c}`}
                  onClick={() => update((s) => withItem(s, c))}
                >
                  <CurrencyIcon currency={c} size={18} title="" />
                </button>
              ))}
            <CurrencySearch
              first={state.recent}
              placeholder="What are you buying?"
              width={200}
              onPick={(c) => update((s) => withItem(s, c))}
            />
          </span>
        }
      >
        {item ? (
          <>
            <div className="row mb" style={{ gap: 8 }}>
              <CurrencyIcon currency={item} size={26} />
              <span className="heading heading--md">{item}</span>
            </div>
            <ComparePanel
              item={item}
              columns={columns}
              state={state}
              spot={spot}
              chosen={chosen}
              onOrder={(payer, side, value) => setOrder(payer, { [side]: value })}
              onChange={change}
            />
          </>
        ) : (
          <p className="dim">Pick what you're buying: a few letters, Enter.</p>
        )}
      </Panel>
      {item && (
        <Panel title="Buy order">
          <OrderPanel
            item={item}
            column={columns.find((c) => c.payer === chosen)}
            target={state.target}
            onTarget={(target) => change({ target })}
            onUse={(lot: Lot) =>
              chosen && setOrder(chosen, { want: String(lot.items), have: String(lot.pay) })
            }
          />
        </Panel>
      )}
    </div>
  );
}
