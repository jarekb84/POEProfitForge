# Price proxy (Cloudflare Worker)

A thin allowlisted proxy in front of third-party price data (poe.ninja today).
poe.ninja sends no CORS headers, so the browser cannot call it directly.

Routes: `/ninja/<path>` → `https://poe.ninja/<path>`, only for allowlisted
path prefixes. Responses are cached at the edge for five minutes.

```sh
cd worker
npm install
npm run dev      # local at http://localhost:8787
npm run deploy   # prints the worker URL
```

Then set `VITE_PRICE_PROXY_URL=https://<worker>.workers.dev` when building the
app. In `vite dev` the same routes are served by Vite's dev proxy, so the
worker is not needed locally.
