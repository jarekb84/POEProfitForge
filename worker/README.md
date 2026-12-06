# Worker (Cloudflare)

One Worker serves the whole app, configured by [`wrangler.toml`](../wrangler.toml)
at the repo root:

- everything except `/proxy/*` is the built SPA from `dist/` (static assets,
  never touches this code);
- `/proxy/ninja/<path>` → `https://poe.ninja/<path>`, only for allowlisted
  paths, cached at the edge for five minutes. poe.ninja sends no CORS headers,
  so the browser cannot call it directly; same origin means no CORS here either.

```sh
npm run deploy      # build the app, deploy app + proxy; prints the URL
npm run cf:dev      # build, then run the production setup at http://localhost:8787
```

In `vite dev` the same `/proxy/ninja` routes are served by Vite's dev proxy,
so the Worker is not needed for day-to-day work.

Git-connected deploys (Cloudflare Workers Builds): build command
`npm run build`, deploy command `npx wrangler deploy`, root directory `/`.
