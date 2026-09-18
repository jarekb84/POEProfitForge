/**
 * Allowlisted pass-through to upstream price sources. Keep this thin: it adds
 * CORS, a browser-like User-Agent, and edge caching — nothing else.
 */
interface Env {
  ALLOWED_ORIGINS?: string;
}

// Cloudflare's default edge cache; not part of the standard WebWorker lib.
declare const caches: CacheStorage & { default: Cache };

const UPSTREAMS: Record<string, { base: string; allow: RegExp[] }> = {
  ninja: {
    base: "https://poe.ninja",
    allow: [
      /^\/poe2\/api\/economy\/exchange\/current\/overview$/,
      /^\/poe2\/api\/data\/index-state$/,
    ],
  },
};

const CACHE_SECONDS = 300;

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get("Origin") ?? "";
    const cors = corsHeaders(origin, env.ALLOWED_ORIGINS ?? "*");
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (request.method !== "GET")
      return withHeaders(new Response("Method not allowed", { status: 405 }), cors);

    const url = new URL(request.url);
    const [, upstreamKey, ...rest] = url.pathname.split("/");
    const upstream = upstreamKey ? UPSTREAMS[upstreamKey] : undefined;
    const path = `/${rest.join("/")}`;
    if (!upstream?.allow.some((re) => re.test(path))) {
      return withHeaders(new Response("Not found", { status: 404 }), cors);
    }

    const target = new URL(upstream.base + path);
    target.search = url.search;
    const cacheKey = new Request(target.toString(), { method: "GET" });
    const cache = caches.default;
    let response = await cache.match(cacheKey);
    if (!response) {
      const res = await fetch(target.toString(), {
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; POEProfitForge/1.0)",
          Accept: "application/json",
        },
      });
      response = new Response(res.body, res);
      response.headers.set("Cache-Control", `public, max-age=${CACHE_SECONDS}`);
      if (res.ok) await cache.put(cacheKey, response.clone());
    }
    return withHeaders(response, cors);
  },
};

function corsHeaders(origin: string, allowed: string): Record<string, string> {
  const list = allowed.split(",").map((s) => s.trim());
  const ok = list.includes("*") || list.includes(origin);
  return {
    "Access-Control-Allow-Origin": ok ? (list.includes("*") ? "*" : origin) : "null",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

function withHeaders(res: Response, headers: Record<string, string>): Response {
  const out = new Response(res.body, res);
  for (const [k, v] of Object.entries(headers)) out.headers.set(k, v);
  return out;
}
