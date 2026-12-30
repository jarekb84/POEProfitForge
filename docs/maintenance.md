# Maintenance log

The recurring checks that keep the app safe and easy to change, when each
last ran, and what's waiting. Do a check when its row is more than a week
old (AGENTS.md → Maintenance), then update its row and add a line under
History.

## Checks

| Check | How | Last done | Result |
|---|---|---|---|
| Dependencies | `npm run audit`, then the policy in [security.md](security.md) | 2026-12-30 | Two advisories on `ws`, in Wrangler's local server only: Waiting. Took the baked releases: TanStack Virtual 3.14.31, Biome 2.6.9, @types/react 19.3.3, knip 6.49.0, Vite 8.4.0, Vitest 5.1.2. |
| Code security review | The checklist in [security.md](security.md) | 2026-12-30 | Over 37 commits since 2026-12-23. Worker, backups and league links unchanged; no new requests, no HTML from strings, every outside link by `LeagueLink` or with `noreferrer`. The two scripts that changed read more words off the page and still send nothing. |
| Hotspots | `npm run hotspots`, then [hotspots.md](hotspots.md) | 2026-12-30 | `ModLine.tsx` out of `ItemDetail.tsx`, pricing an opened item out of `ItemDossier.tsx`. The panels of `features/pricing/` have their own folder; every file under `src/` says what it owns. |
| Dead code | `npm run dead` (also in `npm run check` and the pre-commit hook) | 2026-12-30 | Clean. Nothing kept on purpose. |

## Waiting

Updates held back by the 30-day rule, or not worth taking yet. Look again on
the revisit date.

| What | Why | Revisit |
|---|---|---|
| `overrides.source-map-js` = 1.2.2 in package.json | Pins the oldest release with the DoS fix; 1.3.0 was 7 days old. Remove the override once 1.3.x is 30 days old. | 2027-01-06 |
| Vitest's `fsModuleCache` (off in `vitest.config.ts`) | It went stale after edits and broke every test file's load (History, 2026-12-06). Turn it back on when a release fixes it, and edit-format-test a few times to check. Twice on 2026-12-15, with the cache off, the first run after edits failed every file at `describe` ("Cannot read properties of undefined (reading 'config')": the runner missing) and the next run passed; not reproduced on demand. A third and fourth time the same day: each the first run after files changed on disk (once `npm run lint:fix`, once only `npm version` writing package.json); each rerun passed. The trigger looks like "first run after any change", not the tests. If it recurs, look at Vitest's runner resolution, not at the tests. 2026-12-17: reproducible — a new test file fails for about a minute after it is written (History). | 2027-01-06 |
| @types/node 26 | We build and run on Node 22. Move with the Node version. | 2027-01-15 |
| `ws` 8.23.1 (GHSA-rx28-c24h-x234, GHSA-w7p6-25gg-jppr, both high: denial of service) | Only through Wrangler → miniflare, the server behind `npm run cf:dev`; the app and the deployed Worker have none of it. 8.23.2 has the fix and was 21 days old on 2026-12-30. Take it by an override, or a Wrangler that has it. | 2027-01-08 |
| Newer releases of everything taken on 2026-12-30, and of Wrangler, plugin-react, fake-indexeddb, TypeScript and Playwright | All under 30 days old that day. | 2027-01-06 |

## History

- **2026-12-30, a maintenance round.** All four checks, then a look for trouble with the day's backup loaded: every page at eight window
  widths, 60 items opened under each of their builds, page switches timed on production builds of 1.24 and 1.25.
  Found and fixed: row ends out of their box, some under the toolbox, on five pages below 1550 px (a browser test holds it now); the ring's Modifiers tab
  recalculating at every visit; Re-grade changing sold items; a filter left on Any read as "price: null".
  Measured and left: the first visit to that tab, about 550 ms with 1,300 listings and 180 sales.

- **2026-12-30, one item, several builds.** Dependencies taken by exact version first: `npm install -D vite@^8.4.0` takes the newest in the
  range, not the baked one. Install `vite@8.4.0 --save-exact --package-lock-only`, put the `^` back, then `npm ci`.
  Vitest's load failure came back on most first runs after an edit (5.1.1); the drive letter's case is not the cause. On 5.1.2 it hasn't
  shown yet, in a handful of runs. "Invalid hook call" once: `node_modules/.vite/deps` deleted, server restarted.

- **2026-12-29, forty rings.** Dependencies looked at early: no known vulnerabilities. Baked and not taken this round: TanStack Virtual 3.14.29, Biome 2.6.9,
  @types/react 19.3.3, knip 6.49.0, Vite 8.4.0, Vitest 5.1.2. Dead code clean.

- **2026-12-28, weights from own sales.** No check due. The pricing browser test began failing one run in three: a results page and its
  mark on the item were two writes, and a row just left took back the next one's focus. Now one write, and a row only drops its own
  request. 24 repeats passed, as on the version before (`npx playwright test pricing --repeat-each=24 --workers=6`).

- **2026-12-28, evidence like with like.** No check due. `npm version` changed the lock file, Vite rebuilt its dependency cache mid-run,
  and every browser test failed on "Invalid hook call" (two copies of React). Deleting `node_modules/.vite/deps` and running one test
  first fixed it. Vitest's load failure came back twice in the same minutes and passed after.

- **2026-12-23, what beats an item.** Security review, hotspots and dead code were due and done. Vitest 5.1.1
  loaded this round's one new test file at the first try.

- **2026-12-22, the 1.14.0 deploy failed at `npm ci`.** The lock was written by npm 11, which left out three
  optional `@emnapi` entries that npm 10.9.2 (Cloudflare's) requires. Rewritten with 10.9.2; AGENTS.md now ends
  every dependency change with a dry-run install on that version.

- **2026-12-22, weighted pricing.** Dependencies checked (their revisit date). With Vitest 5.1.0 the load
  failure came back all session on new test files; the first new file after 5.1.1 loaded at once. One
  try isn't proof: drop its Waiting row if a week passes without it. The vendored modifier list is the 1.0
  one now; each vendored file has its own pin in `scripts/vendor-data.mjs`.

- **2026-12-17, pricing pass and time spent.** No check due. The Vitest
  load failure ("reading 'config'" at `describe`) now reproduces on
  demand: a newly written test file fails, alone or in the whole suite,
  for roughly the first minute after it is written (three or four runs in
  a row), then passes with nothing changed. Four new test files did it
  every time. The Waiting row's lead: something keyed on a file's recent
  mtime, not the edits as such.

- **2026-12-17, restock and recent second looks.** No check due. The
  Vitest load failure came back once more, the first run after new files
  (every file at `describe`; the re-run passed). Hotspots: `features.css`
  was split before the summary's new blocks (hotspots.md History).

- **2026-12-17, the exchange's revisions.** No check due. The Vitest
  load failure recurred once more (every file at once, the first
  `npm run check` after a burst of edits; the re-run passed). Separately:
  two dev servers (`npm run smoke`'s on 5175 and another) share Vite's
  dependency cache in `node_modules/.vite`, and stopping one mid-optimize
  left mismatched React bundles ("reading 'useReducer'" on a blank page).
  `--force` on the next start cleared it. Stop an `npx vite` by its node
  child; ending `npx` alone leaves it listening.

- **2026-12-15, feedback round 7.**
  - Dependencies: no advisories; six baked dev-tool releases taken, among
    them Playwright 1.65.1 (`npx playwright install chromium` once).
  - Security review: one fix (a restored toolbox setting is read clamped).
  - Hotspots: two summary splits ahead of the round's changes.
  - **The Vitest load failure recurred twice** ("reading 'config'" at the
    first `describe` of every file, "Vitest failed to find the runner"),
    each on the first `npm run check` after a burst of edits that created
    files, with `fsModuleCache` off. An immediate re-run passed both times;
    clearing `node_modules/.vite` and editing files on purpose did not
    reproduce it. VS Code's Playwright test server was running throughout.
    Not fixed: next time, keep the failing run's full log and the list of
    `node_modules/.vite*` contents before re-running.

- **2026-12-06, the first round (before the 1.0 league).**
  - Added knip (`npm run dead`), `scripts/audit.mjs`, `scripts/hotspots.mjs`,
    TypeScript's `noUnusedLocals`/`noUnusedParameters`, and this log with
    [security.md](security.md) and [hotspots.md](hotspots.md).
  - Vite 8.3.6, Vitest 5.1.0 and source-map-js 1.2.2 for 10 dev-tool
    advisories; React 19.3.1, Dexie 4.4.7, TanStack Virtual 3.14.26,
    plugin-react 6.2.1, fake-indexeddb 6.2.7, Biome 2.6.6. Markdown is kept
    out of Biome 2.6 (it breaks the PRDs' frontmatter).
  - npm 10.9 crashes resolving Vitest's optional peers ("edgesOut"); the
    lock was resolved with `npx npm@11.21.2 install --package-lock-only`.
  - Security review over the whole app: one fix (saved links are http(s) only).
  - Vitest 5.1 turned on its on-disk transform cache (`fsModuleCache`,
    `node_modules/.vitest-cache`) by default. After edits it went stale and
    every test file failed to load ("Vitest failed to find the runner",
    "reading 'config'" at the first `describe`) until the cache was moved
    aside. Switched off in `vitest.config.ts`; the suite runs in ~2 s anyway.
    Revisit when a Vitest release notes a fix.
