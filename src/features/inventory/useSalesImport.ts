// The trade site's sales history, pasted or copied in on any page: what is certain is written at once, the rest waits to be asked.
import {
  createContext,
  createElement,
  type ReactNode,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { href, navigate } from "@/app/router";
import type { Item } from "@/domain/batch";
import {
  looksLikeTradeHistory,
  parseTradeHistory,
  type TradeHistory,
  type TradeSale,
} from "@/domain/item-text/trade-history";
import { columnAmountText } from "@/domain/money";
import { useAllBatches } from "@/features/batches/batch.repo";
import { useAllItems } from "@/features/items/item.repo";
import { type ImportedSale, importSales, undoImport } from "@/features/items/sale.repo";
import { batchesInLeague, itemsInBatches } from "@/features/league/league";
import { atAsking } from "@/features/repricing/slide";
import { useLeague } from "@/features/settings/settings.repo";
import { summarize } from "@/features/summary/profit";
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

/** One import for the whole app: started on any page and told there in a toast; the inventory has it all, with the questions. */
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

  const undo = async ({ done }: Import) => {
    await undoImport(done);
    setState(undefined);
  };

  const recorded = useMemo(() => {
    const ids = new Set(state?.done.flatMap((d) => (d.before.sale ? [] : [d.itemId])));
    return (items ?? []).filter((i) => ids.has(i.id) && i.sale);
  }, [items, state]);

  // Away from the inventory a toast tells what came of it, once the sales are among the items.
  const told = useRef<Import>(undefined);
  const expected = state?.done.filter((d) => !d.before.sale).length ?? 0;
  useEffect(() => {
    if (!state || told.current?.history === state.history || recorded.length < expected) return;
    told.current = state;
    if (window.location.hash.startsWith(href({ view: "inventory" }))) return;
    const { profit } = summarize(recorded, atAsking);
    const text = [
      recorded.length > 0
        ? `${recorded.length} sale${recorded.length === 1 ? "" : "s"} recorded, ${profit >= 0 ? "+" : ""}${columnAmountText(profit)} div`
        : "No new sales",
      ...(checks.length > 0 ? [`${checks.length} to check`] : []),
    ].join(" · ");
    if (checks.length > 0)
      toast.notify(text, { label: "Check", run: () => navigate({ view: "inventory" }) });
    else if (state.done.length > 0)
      toast.notify(text, { label: "Undo", run: () => guarded(() => undo(state)) });
    else toast.notify(text);
  });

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
    undo: () => guarded(() => undo(state), "Import undone."),
    close: () => setState(undefined),
  };
  return { current, fromClipboard };
}
