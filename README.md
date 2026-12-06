# Profit Forge

A craft-profitability tracker for Path of Exile 2. Define a craft and its
variants, paste bases as you buy them, apply materials in one action, paste
results to grade them, record sales, and see which crafts actually make money
— with costs and revenue frozen at the prices that applied when they happened.

Everything lives in your browser (IndexedDB). Export a backup from Settings.

## Run

```sh
npm install
npm run dev        # http://localhost:5173 — market prices proxied by Vite
npm run check      # typecheck + lint + tests
npm run smoke      # golden path in headless Chromium (once: npx playwright install chromium)
npm run build      # static site in dist/
npm run deploy     # build + deploy to Cloudflare (app and price proxy, one Worker)
```

Deployed, one Cloudflare Worker serves both the app and the price proxy on the
same origin; see [`worker/`](worker/README.md).

## In-game setup

Turn on **Options → Interface → Advanced Mod Descriptions** before copying
items (Ctrl+C on an item). That is where modifier tiers and prefix/suffix
information come from.

## Layout

- `src/domain` — pure logic: money normalization, item-text parsing, entity types
- `src/db` — Dexie schema, migrations, backup
- `src/knowledge` — vendored Exiled Exchange 2 data behind one interface
- `src/features/*` — one folder per concern; `*.repo.ts` holds the mutations
- `src/ui` — shared primitives (icons, money display, paste capture, inputs)
- `worker/` — Cloudflare Worker: serves the app, proxies prices (config: `wrangler.toml`)

See [AGENTS.md](AGENTS.md) for the principles every change follows, and
[docs/](docs/README.md) for the PRDs.

## Credits

Item, modifier and currency data from
[Exiled Exchange 2](https://github.com/Kvan7/Exiled-Exchange-2) (MIT — see
`src/knowledge/vendor/ee2/LICENSE`). Market prices from poe.ninja.
