// The exchange's rates: each pair's market figure (poe.ninja's pair, else the price snapshot) and the spot in use (typed, else market).
import { anchorsOf, CHAOS, type CurrencyName, DIVINE, EXALTED, type Rates } from "@/domain/money";
import type { PairHistory } from "@/features/prices/source";
import type { ExchangeState } from "./exchangeState";
import { amountOf, type Spot } from "./ratio";
import { usePairHistory } from "./usePairHistory";

const pairOf = (pairs: PairHistory[] | undefined, c: CurrencyName) =>
  pairs?.find((p) => p.currency === c);

/**
 * The market's figure for a rate is the exchange pair itself where poe.ninja
 * has it: exalts for chaos trades at its own ratio, not at what divines
 * imply. Before that loads, or without it, the price snapshot's.
 */
export function useSpot(
  league: string,
  state: ExchangeState,
  rates: Rates | undefined,
): {
  market: Partial<Spot>;
  spot: Spot | undefined;
  history: Partial<Record<keyof Spot, PairHistory>>;
} {
  const perDiv = usePairHistory(league, DIVINE);
  const perChaos = usePairHistory(league, CHAOS);
  const history = {
    exPerDiv: pairOf(perDiv, EXALTED),
    chaosPerDiv: pairOf(perDiv, CHAOS),
    exPerChaos: pairOf(perChaos, EXALTED),
  };
  const snap = anchorsOf(rates);
  const market: Partial<Spot> = {
    exPerDiv: history.exPerDiv?.rate ?? snap.exPerDiv,
    chaosPerDiv: history.chaosPerDiv?.rate ?? snap.chaosPerDiv,
    exPerChaos: history.exPerChaos?.rate ?? snap.exPerChaos,
  };
  const exPerDiv = amountOf(state.exPerDiv) ?? market.exPerDiv;
  const chaosPerDiv = amountOf(state.chaosPerDiv) ?? market.chaosPerDiv;
  const exPerChaos = amountOf(state.exPerChaos) ?? market.exPerChaos;
  const spot =
    exPerDiv && chaosPerDiv && exPerChaos ? { exPerDiv, chaosPerDiv, exPerChaos } : undefined;
  return { market, spot, history };
}
