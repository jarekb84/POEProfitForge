# Security

Profit Forge is a static app with one thin Worker. The bar: "the user's data
never leaves the browser, the Worker can reach nothing but the prices it
exists for, and nothing the app loads or imports can do more than show it."
This page says how, the dependency policy, and the checklist for the
recurring review ([maintenance.md](maintenance.md) logs when it last ran).

## What protects the user's data

| Layer | How |
|---|---|
| Network | The app fetches only its own origin's `/proxy/*` (`features/prices/poeNinja.ts`). Nothing is sent but a league name, an overview type and, for a currency's history, its poe.ninja details id (`poeNinjaHistory.ts`). The one other request is Google Fonts (Cinzel, Inter) from `index.html`; it carries no data. No analytics. |
| The Worker | `worker/src/index.ts` serves the built app and proxies `GET` only, to `https://poe.ninja` only, on an allowlist of exact paths (the economy overview, a currency's details, and the league list). Anything else is a 404. No secrets, no state, no cookies. |
| Storage | IndexedDB (Dexie) in the user's browser. Backups are files the user downloads; importing one validates and migrates it (`db/backup.ts`) before writing. |
| Untrusted input | Pasted item text, pasted trade results, trade links (their encoded query), imported backups and poe.ninja responses. A trade link that does not decode stays a plain link; the page script's JSON is checked field by field (`trade-page.ts`). Item text is parsed by our own reader into plain records and never rejected (`warnings` instead). All of it is rendered by React, which escapes it. |
| Links | Saved links render through one anchor, `features/league/LeagueLink.tsx`: only `http(s)` URLs get an `href`, always `target="_blank" rel="noreferrer"`. The league rewrite (`league/links.ts`) touches one path segment of four exact URL shapes (trade search and exchange, poe.ninja builds and economy). |
| The browser scripts | `public/scripts/*.user.js` (trade site, poe.ninja, meetthemarket.gg), installed by the user from Settings. Each adds a button that reads what the page has loaded and copies it: no requests, no session, no seller names, no clicks on the trade site. What they copy is checked field by field when pasted (`trade-page.ts`, `site-data.ts`). |
| UI | No `dangerouslySetInnerHTML`, `innerHTML`, `eval` or `new Function`. |

Not done yet: a Content-Security-Policy. The smoke test runs the dev server,
whose inline module preamble a strict policy would block, so a policy would
ship untested. Revisit when the smoke test can run against a production build.

## Dependencies

- `npm run audit` (`scripts/audit.mjs`) checks every locked package against
  the OSV database (the GitHub advisories) and lists newer releases of the
  direct dependencies. It sends package names and versions only.
- **Let releases bake.** Move to a release once it's at least 30 days old.
  The exception is a fix for a vulnerability rated critical or high that
  reaches the app: take the oldest release with the fix, whatever its age.
- Most dependencies are build tools that never ship (Vite, Vitest, Biome,
  Playwright, knip, Wrangler). An advisory in one of those matters only if
  it can reach this machine through the dev server.
- An advisory that can't reach the app is noted, not chased;
  [maintenance.md](maintenance.md) keeps it with the date to look again.
- A new major version gets its own commit, with the changelog read first.

## Code review checklist

Run it with the dependency check, when the last review is over a week old,
over what changed since (`git log --stat --since=<last date>`).

1. **New network use.** Any `fetch`, `XMLHttpRequest`, `WebSocket`, remote
   script, font or image. App requests go through `/proxy/*`; a new upstream
   is a new allowlist entry in the Worker, with exact paths.
2. **The Worker.** Still `GET` only, still exact-path allowlists, still no
   way to name the upstream host from the request.
3. **HTML from strings.** Any `dangerouslySetInnerHTML`, `innerHTML`, `eval`,
   or an `href` built from stored or pasted text that doesn't go through
   `LeagueLink` (or `encodeURIComponent` for our own hash routes).
4. **Untrusted input.** A new parser or import step copes with missing or
   malformed parts (skips them and says so), and doesn't grow without bound
   on a crafted paste or backup.
5. **Secrets.** The app and the Worker hold none. Anything that would add one
   needs a design note first.
