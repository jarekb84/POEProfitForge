// The trade site's sales history, pasted or copied in on any page: what is certain is written at once, the rest waits to be asked.
import { createContext, createElement, type ReactNode, useContext, useMemo, useState } from "react";
import type { Item } from "@/domain/batch";
import {
  looksLikeTradeHistory,
  parseTradeHistory,
  type TradeHistory,
  type TradeSale,
} from "@/domain/item-text/trade-history";
import { useAllBatches } from "@/features/batches/batch.repo";
import { useAllItems } from "@/features/items/item.repo";
import { type ImportedSale, importSales, undoImport } from "@/features/items/sale.repo";
import { batchesInLeague, itemsInBatches } from "@/features/league/league";
import { useLeague } from "@/features/settings/settings.repo";
import { usePagePaste } from "@/ui/paste";
import { useGuarded, useToast } from "@/ui/toast";
import { planSales, type SaleCheck, type SaleMatch, type SalePlan } from "./saleMatch";

interface Import {
  history: TradeHistory;
  league: string;
  /** What was certain when it was pasted. */
  first: SalePlan;
  done: ImportedSale[];
}

export interface SalesImport extends Import {
  /** Still to be asked: against the items as they are now, so one answered drops out. */
  checks: SaleCheck[];
  /** The items it recorded as sold, as they are now. */
  recorded: Item[];
  take: (matches: SaleMatch[]) => Promise<void>;
  dismiss: (sale: TradeSale) => void;
  undo: () => Promise<void>;
  close: () => void;
}

const written = (m: SaleMatch) => ({ itemId: m.item.id, ...m.sale });

interface Importing {
  current?: SalesImport;
  fromClipboard: () => Promise<void>;
}

const Ctx = createContext<Importing>({ fromClipboard: async () => {} });

/** One import for the whole app: started from the toolbox on any page, its questions are on the inventory. */
export const SalesImportProvider = ({ children }: { children: ReactNode }) =>
  createElement(Ctx.Provider, { value: useImporting() }, children);

export const useSalesImport = (): Importing => useContext(Ctx);

function useImporting(): Importing {
  const items = useAllItems();
  const batches = useAllBatches();
  const selected = useLeague();
  const toast = useToast();
  const guarded = useGuarded();
  const [state, setState] = useState<Import>();
  const [dismissed, setDismissed] = useState<ReadonlySet<TradeSale>>(new Set());

  const inLeague = (league: string): Item[] =>
    itemsInBatches(items ?? [], batchesInLeague(batches ?? [], league));

  const read = (text: string) =>
    guarded(async () => {
      const history = parseTradeHistory(text);
      const league = history.league ?? selected;
      if (!league || history.sales.length + history.unread.length === 0)
        return toast.error("No sales in what was copied: copy it again.");
      const tracked = inLeague(league);
      if (tracked.length === 0) return toast.error(`Nothing is tracked here in ${league}.`);
      const first = planSales(history.sales, tracked);
      const done = await importSales([...first.record, ...first.retime].map(written), league);
      setDismissed(new Set());
      setState({ history, league, first, done });
    });

  usePagePaste(looksLikeTradeHistory, (text) => void read(text));

  // biome-ignore lint/correctness/useExhaustiveDependencies: `inLeague` only reads `items` and `batches`
  const checks = useMemo(() => {
    if (!state) return [];
    const now = planSales(state.history.sales, inLeague(state.league));
    // Certain ones still open: no rate for their currency, or an answer just left them the only one.
    const open = [...now.record, ...now.retime].map((m) => ({ sale: m.sale, options: [m.item] }));
    return [...now.check, ...open].filter((c) => !dismissed.has(c.sale));
  }, [state, items, batches, dismissed]);

  const fromClipboard = async () => {
    let text: string;
    try {
      text = await navigator.clipboard.readText();
    } catch {
      return toast.notify("The browser keeps the clipboard to itself: press Ctrl+V instead.");
    }
    if (looksLikeTradeHistory(text)) return read(text);
    toast.error(
      "No sales on the clipboard. On the trade site's Merchant History, click the Profit Forge button (Settings, Scripts; install it again if it says there are no results).",
    );
  };

  const recorded = useMemo(() => {
    const ids = new Set(state?.done.flatMap((d) => (d.before.sale ? [] : [d.itemId])));
    return (items ?? []).filter((i) => ids.has(i.id) && i.sale);
  }, [items, state]);

  const current = state && {
    ...state,
    checks,
    recorded,
    take: (matches: SaleMatch[]) =>
      guarded(async () => {
        const done = await importSales(matches.map(written), state.league);
        setState((s) => s && { ...s, done: [...s.done, ...done] });
        if (done.length < matches.length)
          toast.error("No rate for that currency: add one in the price toolbox first.");
      }),
    dismiss: (sale: TradeSale) => setDismissed((d) => new Set(d).add(sale)),
    undo: () =>
      guarded(async () => {
        await undoImport(state.done);
        setState(undefined);
      }, "Import undone."),
    close: () => setState(undefined),
  };
  return { current, fromClipboard };
}
