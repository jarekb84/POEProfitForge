---
title: League-week prep — links that follow the league, versions, branding, maintenance
created: 2026-12-06 18:30 CST
source: one long voice note, five days before PoE2 1.0 (Conquerors of Wraeclast, 2026-12-11)
status: implemented 2026-12-06
builds-on: docs/prds/2026-09-19/league-support.md
---

# League-week prep

Two months since the last round. The app is deployed and works; 1.0 starts
in five days, and the first weekend goes to the campaign. What's wanted now
is everything that would otherwise interrupt using the app once crafting
starts: saved links that still work next league, a clearer league picker, the
app's name and version on screen, and the maintenance a two-month-old
codebase is due.

## 1. Saved links follow the league

Research and base-search links are saved during one league and name it in
their path:

- `https://www.pathofexile.com/trade2/search/poe2/Forbidden%20Rites/<search id>`
- `https://poe.ninja/poe2/builds/forbiddenrites?class=…&skills=…&items=…`

They now open in the league selected in Settings. The stored URL is never
rewritten: the link that opens is computed when it renders, so switching the
league back restores it, and the edit form still shows what was pasted.

**Strict matching, as asked.** Exactly two shapes, and only the one path
segment that names the league:

| Site | Shape | League segment |
|---|---|---|
| Trade | `https://(www.)pathofexile.com/trade2/search/poe2/<League>/…` or `…/<League>?q=…` | The league's name, URL-encoded ("HC%20Forbidden%20Rites") |
| poe.ninja | `https://poe.ninja/poe2/builds/<slug>…` | poe.ninja's slug ("forbiddenriteshc") |

Everything else opens as saved: other sites, other pages of these sites
(poe.ninja's economy pages, the trade site's bulk exchange), PoE 1 links, a
builds page with no league in its path.

**Spellings come from poe.ninja, not from guessing.** Its league list
(`/poe2/api/data/index-state`) gives both: `name` is the trade site's id
(it matches `pathofexile.com/api/trade2/data/leagues` exactly) and `url` is
the slug. The list is kept in settings, so links work offline. A league it
hasn't listed yet gets a derived slug (letters and digits, then "hc"/"ssf"),
tested against every league poe.ninja lists today. Listed slugs win, because
some differ from any rule (the Exilecon qualifiers' slugs end in "ssf"; their
names don't say so).

Hover on a retargeted link says so: the URL it opens, and "saved for another
league; opens in the one selected in Settings".

## 2. Leagues grouped by game version

The league picker (Settings) and the rail's league lens group each league
with its hardcore and SSF variants, under its game version:

- 1.0.0 · Conquerors of Wraeclast (from 2026-12-11)
- 0.5.5 · Forbidden Rites (event league, 2026-09-04)
- 0.5.0 · Runes of Aldur
- Standard: Standard, Hardcore — always last

No API carries versions, so they are a three-line table in
`features/league/catalogue.ts`; add a line when a league is announced. A
league missing from it still groups with its variants, without a version.
Private and event leagues group by their own name. The lens also shows the
selected league's version beside its batch count.

## 3. The app's name and version on screen

The rail's top reads the anvil mark, "Profit Forge" in the heading face, and
the version (v1.0.0 → v1.1.0 with this round); the commit stays on hover.
The browser tab gets the same anvil as its icon instead of the generic globe.

## 4. Maintenance: easy and safe to extend

The engineering practices from the user's other two apps (Annum, Stellaris
Analyzer), minus what's specific to those domains, are now in AGENTS.md:
working from long voice notes, groundwork-first commits, dead code, hotspots,
the four recurring checks, the dependency table, versions and deploys. The
first round of each check ran:

- **Dead code.** knip in `npm run check` and the pre-commit hook; TypeScript's
  `noUnusedLocals`/`noUnusedParameters`. 51 exports lost `export`; 12
  declarations nothing used were deleted, including a trade-link builder only
  its test called.
- **Dependencies.** 10 advisories, all in dev tools (Vite, Vitest,
  source-map-js), fixed with releases past the 30-day bake; the baked minor
  and patch releases taken. No known vulnerabilities now.
- **Security review.** The Worker is an exact-path allowlist to poe.ninja;
  no HTML from strings. One fix: a saved link renders only as http(s) (a
  backup import skips the forms that add the scheme).
- **Hotspots.** Item accounting left `domain/entities.ts`, date helpers left
  `ui/primitives.tsx`, the summary's grouping left `SummaryPage.tsx`; the
  watchlist ([../../hotspots.md](../../hotspots.md)) says when each other
  busy file is due.
- One flaky test (a fixed 30 ms wait for IndexedDB) now waits for its value.

## Deferred

- **poe.ninja economy pages and trade bulk-exchange links.** Same idea, other
  shapes (`poe.ninja/poe2/economy/<slug>/…`, `trade2/exchange/poe2/<League>`).
  Not asked for, and the request was to match strictly. Each is one row in
  `league/links.ts` when wanted.
- **Prompting to switch when a new league appears.** At 1.0 the picker will
  list Conquerors of Wraeclast first; switching is still one choice in
  Settings.
- **Ruthless and custom leagues** need nothing special: they arrive in
  poe.ninja's list and group by name.
- **Playwright 1.65** needs a new Chromium download; next maintenance round.
