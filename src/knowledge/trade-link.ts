/**
 * Trade search links read and written. The site keeps a whole search in the
 * last part of its URL: JSON, gzipped, in URL-safe base64. Undocumented, so
 * a link that doesn't read stays what it always was, a link. Nothing here
 * contacts the site.
 */
import type { TradeFilterGroup, TradeQuery, TradeStatGroup } from "@/domain/trade-query";

const SEARCH_LINK =
  /^(https?:\/\/(?:www\.)?pathofexile\.com\/trade2\/search\/poe2\/[^/?#]+)\/(H4sI[\w-]+)/;

/** A real search is a few KB; past this it isn't one, whatever it unpacks to. */
const MAX_BYTES = 256 * 1024;

/** The search in `url`, or undefined when it isn't a trade search that carries one. */
export async function decodeTradeLink(url: string): Promise<TradeQuery | undefined> {
  const payload = SEARCH_LINK.exec(url.trim())?.[2];
  if (!payload || payload.length > MAX_BYTES) return undefined;
  try {
    const packed = Uint8Array.from(atob(payload.replace(/-/g, "+").replace(/_/g, "/")), (c) =>
      c.charCodeAt(0),
    );
    return readQuery(JSON.parse(await unzip(packed)));
  } catch {
    return undefined;
  }
}

/** `url` (a link that decodes) with its search replaced by `query`; same league. */
export async function encodeTradeLink(url: string, query: TradeQuery): Promise<string | undefined> {
  const base = SEARCH_LINK.exec(url.trim())?.[1];
  if (!base) return undefined;
  const stream = new Blob([JSON.stringify(query)])
    .stream()
    .pipeThrough(new CompressionStream("gzip"));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  const text = Array.from(bytes, (b) => String.fromCharCode(b)).join("");
  return `${base}/${btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")}`;
}

async function unzip(packed: Uint8Array<ArrayBuffer>): Promise<string> {
  const reader = new Blob([packed])
    .stream()
    .pipeThrough(new DecompressionStream("gzip"))
    .getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let out = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return out + decoder.decode();
    size += value.byteLength;
    if (size > MAX_BYTES) {
      await reader.cancel();
      throw new Error("Too large to be a search.");
    }
    out += decoder.decode(value, { stream: true });
  }
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** Untyped JSON to a query, keeping only groups and filters shaped like ones. */
function readQuery(json: unknown): TradeQuery | undefined {
  const raw = isRecord(json) && isRecord(json.query) ? json.query : json;
  if (!isRecord(raw)) return undefined;
  const stats = (Array.isArray(raw.stats) ? raw.stats : []).filter(
    (g): g is TradeStatGroup =>
      isRecord(g) &&
      typeof g.type === "string" &&
      Array.isArray(g.filters) &&
      g.filters.every((f) => isRecord(f) && typeof f.id === "string"),
  );
  const filters = Object.fromEntries(
    Object.entries(isRecord(raw.filters) ? raw.filters : {}).filter(
      (e): e is [string, TradeFilterGroup] => isRecord(e[1]) && isRecord(e[1].filters),
    ),
  );
  if (stats.length === 0 && Object.keys(filters).length === 0) return undefined;
  return { ...raw, stats, filters };
}
