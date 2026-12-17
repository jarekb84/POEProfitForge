/**
 * The app's one server piece. Static files come straight from the assets
 * binding (wrangler.toml); only `/proxy/*` runs this code: an allowlisted
 * pass-through to upstream price sources that adds a browser-like User-Agent
 * and edge caching — nothing else. Same origin as the app, so no CORS.
 */
interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
}

// Cloudflare's default edge cache; not part of the standard WebWorker lib.
declare const caches: CacheStorage & { default: Cache };

const UPSTREAMS: Record<string, { base: string; allow: RegExp[] }> = {
  ninja: {
    base: "https://poe.ninja",
    allow: [
      /^\/poe2\/api\/economy\/exchange\/current\/(overview|details)$/,
      /^\/poe2\/api\/data\/index-state$/,
    ],
  },
};

const CACHE_SECONDS = 300;

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const [, prefix, upstreamKey, ...rest] = url.pathname.split("/");
    if (prefix !== "proxy") return env.ASSETS.fetch(request);
    if (request.method !== "GET") return new Response("Method not allowed", { status: 405 });

    const upstream = upstreamKey ? UPSTREAMS[upstreamKey] : undefined;
    const path = `/${rest.join("/")}`;
    if (!upstream?.allow.some((re) => re.test(path))) {
      return new Response("Not found", { status: 404 });
    }

    const target = new URL(upstream.base + path);
    target.search = url.search;
    const cacheKey = new Request(target.toString(), { method: "GET" });
    const cache = caches.default;
    const cached = await cache.match(cacheKey);
    if (cached) return cached;

    const res = await fetch(target.toString(), {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; POEProfitForge/1.0)",
        Accept: "application/json",
      },
    });
    const response = new Response(res.body, res);
    response.headers.set("Cache-Control", `public, max-age=${CACHE_SECONDS}`);
    if (res.ok) await cache.put(cacheKey, response.clone());
    return response;
  },
};
