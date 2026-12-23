// The searches behind saved links, unpacked once per link and shared: names on the Builds page, matches while pricing.
import { useEffect, useMemo, useState } from "react";
import type { TradeQuery } from "@/domain/trade-query";
import { decodeTradeLink } from "@/knowledge/trade-link";

/** Settled ones by link; null: it carries no search the app can read. */
const known = new Map<string, TradeQuery | null>();

/** Each link's search, for the links that carry one. Fills in a moment after a link is first seen. */
export function useTradeQueries(urls: Array<string | undefined>): Map<string, TradeQuery> {
  const key = urls.filter(Boolean).join("\n");
  const [settled, bump] = useState(0);
  useEffect(() => {
    const missing = key.split("\n").filter((u) => u && !known.has(u));
    if (missing.length === 0) return;
    let live = true;
    void Promise.all(
      missing.map(async (u) => known.set(u, (await decodeTradeLink(u)) ?? null)),
    ).then(() => {
      if (live) bump((n) => n + 1);
    });
    return () => {
      live = false;
    };
  }, [key]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `settled` says the cache has grown
  return useMemo(() => {
    const out = new Map<string, TradeQuery>();
    for (const u of key.split("\n")) {
      const q = known.get(u);
      if (q) out.set(u, q);
    }
    return out;
  }, [key, settled]);
}
