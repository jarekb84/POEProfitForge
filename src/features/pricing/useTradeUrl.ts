// A build's trade link with another search written into it; ready a moment after it is asked for.
import { useEffect, useState } from "react";
import type { TradeQuery } from "@/domain/trade-query";
import { encodeTradeLink } from "@/knowledge/trade-link";

export function useTradeUrl(
  linkUrl: string | undefined,
  search: TradeQuery | undefined,
): string | undefined {
  const [ready, setReady] = useState<{ search: TradeQuery; url: string }>();
  useEffect(() => {
    let live = true;
    if (search && linkUrl)
      void encodeTradeLink(linkUrl, search).then((url) => {
        if (live && url) setReady({ search, url });
      });
    return () => {
      live = false;
    };
  }, [linkUrl, search]);
  // Never the last search's address while the new one is written.
  return ready && ready.search === search ? ready.url : undefined;
}
