# Profit Forge — guidance for every session

A Path of Exile 2 craft-profitability tracker. Single user, static React app,
data in IndexedDB. The original product spec is
`docs/prds/2026-09-17/craft-profitability-tracker.md`; later rounds of
requirements live in `docs/prds/<date>/` (index in `docs/README.md`). This
file is the short version that governs how features get built.

## Before adding any feature — run this, in writing

1. Does something in this codebase already do something similar? (grep first)
2. If yes: is this genuinely different, or the same behavior with different inputs?
3. Same behavior → extend the existing one. Don't fork it.
4. Third copy of a similar thing → stop and introduce the abstraction *now*.
5. Genuinely different → say so and move on. Don't abstract prematurely.

Then ask: does this change leave the codebase easier or harder to extend?

## Friction is the product

Every recorded action duplicates one already performed in-game, so recording
must be nearly free. Testable budget (PRD §7):

- Record a purchased base: **paste + price + Enter**. Nothing else.
- Apply a variant's standard materials to a whole batch: **one action**.
- Apply any standard/situational material to one item: **one click on a
  control already visible on the row**.
- A one-off (any other material, this item only): **"+" on the row, a few
  letters, Enter**; it then has a slot on the row like the planned ones.
- Record a sale: find item, type amount, pick currency, Enter. Snapshot is
  automatic, pre-filled, editable.
- No dropdown that searches a large catalogue for something used every time.
  Frequently-used things are pre-scoped by the variant.
- Reprice the stock: set the price in the game, **one click on the item's tile**
  (or one for a whole tab); finding the tile takes a glance, never a search.
- Price a finished item: **Enter** when a fresh reading covers its score;
  otherwise Check, then one paste of the results page (Ctrl+V or the button)
  — every step on the item's own row.
- Undo/remove is as cheap as the action it reverses (hover ×, two-click confirm,
  never a modal).
- Keyboard-first where repetition happens: paste, tab, type, Enter, next.
- Paste works page-wide (`usePageItemPaste`); the user never clicks into a
  field first.

## Simple surface, full depth on request

Factorio, not mission control. Resting views show only what the current task
needs. Cost breakdowns, price snapshots, ratios, raw item text, grade
explanations live one deliberate interaction away (row chevron, "Cost
breakdown" toggle, hover title). Never in the resting state.

## It fits the room it has

The price toolbox takes 390 px of any window, so a page's own width decides
its layout: `.page` is a size container, and narrow rules are
`@container page (max-width: …)`, never `@media`. Rows wrap, tables drop or
fold what can be had elsewhere; no control ever leaves its box. Look at a
changed page at 1280 px with the toolbox open as well as wide.

## Speed is part of the product

The third goal, next to fewer clicks and less noise: every screen switch,
scroll and click answers at once, at a season's worth of data (hundreds of
items), not just at the ten a test creates. Without breaking what works:
backward-compatible data, no regressions in the friction budget.

- Any list that grows with recorded data renders through `VirtualList`
  (`src/ui/VirtualList.tsx`) — items, batches, summary groups, crafts.
  Tables too (`table` mode, a `<tbody>` per row). A row's open/closed state
  lives above the list (`useOpenRows`): rows unmount when scrolled away.
- A row that must come into view (a paste found it, a paste created it)
  goes through `reveal`, never `getElementById`/`scrollIntoView` — it may
  not be in the DOM.
- Whole-table reads go through the shared, kept-warm queries in
  `src/db/live.ts` (`useAllItems`, `useAllBatches`, `useCrafts`,
  `useAllVariants`, settings, snapshots). Page switches then render from
  memory. Don't add another `useLiveQuery(() => db.x.toArray())`.
- Work that takes a moment and only follows shared data is `kept`
  (`src/domain/kept.ts`): remembered by its inputs, so a page visited again
  shows at once. It compares by identity: feed it what `live.ts` or another
  `kept` returned, not a list made on the spot.
- Nothing expensive per row per render: no `Intl`/`toLocaleString` with
  options (build the formatter once), no filtering the whole item list for
  each group (bucket once).
- Measure before and after on realistic data, in a production build
  (`npm run build && npm run preview`) — dev mode with StrictMode renders
  everything twice and is ~2–3× slower. `e2e/scale.e2e.ts` guards the
  virtualization at 400 items by row counts, never by timings.

## Capture maximally, display minimally

`parseItemText` stores everything a paste offers — raw text, every modifier
with tier/affix/tags/roll ranges, implicit roll, ilvl, properties — even where
no screen shows it. Never trim the parsed record to what the UI needs. Never
reject a paste; accept it with `warnings`.

## The single seams (one home each)

| Concern | Home | Notes |
|---|---|---|
| Currency → divine normalization & money formatting | `src/domain/money.ts` | `FrozenMoney` carries the snapshot id. `formatDivine` picks the denomination; never show `0.01 div`. `<MoneyText>` is the only renderer; a figure frozen at one moment renders `at` its snapshot, an amount paid as `<MoneyAsPaid>`, never re-converted at today's rates. |
| Item text parsing | `src/domain/item-text/parse.ts` | Tiers/affixes come from Advanced Mod Descriptions in the paste, not from a database. |
| Modifier / base / currency knowledge, trade links | `src/knowledge/index.ts` | Vendored EE2 data (`src/knowledge/vendor/ee2`, pinned per file in `scripts/vendor-data.mjs`, recorded in `VERSION.json`, MIT). Re-pull with `npm run vendor:data`. Never fetch at runtime. |
| Materials only one challenge league has | `src/knowledge/league-materials.ts` | Kept by hand (names, trade tags, icons from the trade site's static data) with the poe.ninja type that prices them. Offered and priced only in their league; resolved by name everywhere. Delete a family once the vendored data has it. |
| What can roll on a base (mod pools, family tier counts) | `src/knowledge/modpool.ts` | Vendored RePoE poe2 export (`src/knowledge/vendor/repoe`, pinned). Re-pull with `npm run vendor:repoe`. Loaded in the background at startup (`knowledge/ready.ts`) — grading needs it to place an implicit against the base's affix ladder. |
| The toolbox (every page) | `src/features/prices/PriceToolbox.tsx` (+ `PricesPane.tsx`, `toolboxPage.ts`, `conversion.ts`) | Rendered once by the app shell, in two tabs: prices, and repricing (`repricing/RepricePane.tsx`: the next rounds). Importing sales is the icon beside the prices in every page's heading (`inventory/ImportSalesButton.tsx`), told in a toast. A page adds its own sections with `useToolboxPage`, never a second toolbox. Favorites, folds and name display are settings rows. Three-currency cells are `PriceColumns.tsx`, numbers `columnAmountText`. |
| Market prices | `src/features/prices/source.ts` (+ `poeNinja.ts`) | Same-origin `/proxy/*`: the app's own Cloudflare Worker (`worker/`, `wrangler.toml`) deployed, Vite's dev proxy locally. Swap sources here only. |
| The currency exchange's arithmetic | `src/features/exchange/ratio.ts` (+ `columns.ts`) | Orders as the game says them ("want W, have H"), read exactly, and printed as it does (`gameRatio`); what one costs, in any unit along the direct pair (three typed rates, none derived: `useSpot.ts`); the whole-number batch an order fills in. The tool (`ExchangeTool.tsx`) is one component, on its page and in the toolbox's drawer. Spot rates typed there never write a snapshot. |
| Price snapshots | `src/features/prices/snapshot.repo.ts` | Every frozen figure points at a snapshot. Refreshing never rewrites the past. |
| Grading | `src/features/grading/grade.ts` (+ `weights.ts`) | Pure, explainable, fingerprinted by `rulesVersion`; re-grading is explicit, and a sold item keeps the grade it sold with (`toRegrade` in `rules.ts`). The numbers (class points, tier factors, multipliers) are one global settings row, never per craft. A build's trade weights don't change it: tried twice against sales, [docs/ideas/grade-and-weight.md](docs/ideas/grade-and-weight.md). |
| Which wish list grades an item | `src/features/grading/rules.ts` (`rulesFor`, writes via `wishlist.repo.ts`) | The variant's build's own list when it has one, else the craft's. Never read `craft.desiredMods` to grade. |
| What a variant reads from its build and base | `src/features/builds/bound.ts` | Base search links and base price, read live — never copied onto the variant. A variant naming a base search (`baseSearchId`) is priced by that search only, never by another base of its build. |
| Links that follow the league | `src/features/league/links.ts` (+ `catalogue.ts`, `LeagueLink.tsx`) | A saved trade search or bulk exchange, or a poe.ninja builds or economy page, opens in the selected league. Exact URL shapes only, one path segment; the stored URL never changes. Every saved external link renders through `LeagueLink` (http(s) only). League versions and HC/SSF grouping live in `catalogue.ts`. |
| Trade search links | `src/knowledge/trade-link.ts` (+ `trade-describe.ts`, `domain/trade-query.ts`) | A search is read from its link, described, and written back changed. Undocumented format: one that doesn't read stays a plain link. The app never contacts the trade site and no agent ever runs anything on it. |
| What a trade page showed | `src/domain/item-text/trade-results.ts` (+ `trade-page.ts`), `src/features/pricing/market.repo.ts` | From copied text, or from the user's own button (`public/scripts/trade.user.js`, installed by them): it only reads what is loaded, sends and clicks nothing, and leaves out sellers. Keep it that way. Pages are kept whole in `marketPages`, each with the search it answers and the item it was copied for. |
| What an item scores for a build | `src/features/pricing/score.ts` (+ `itemStats.ts`, `points.ts`) | Rolled value × the build's weight: the link's, or the user's own over it (`build.worth`), pairs worth more together. Explicit, fractured, desecrated and crafted lines; never implicits or runes. Worked out from today's weights, never stored. Each build has its own scale: compare items by it, not builds. |
| What listings compete with an item | `src/features/pricing/marketView.ts` (+ `offers.ts`, `coverage.ts`, `mustHaves.ts`, `defences.ts`) | As good by our score, with the must-haves, as well protected. A page prices an item only when it left no rival out (`gapOf`): not one narrower, a property added on the site included, or older than its hours. Must-haves belong to the item and hold for all its builds. The user's own listings are told by name, base and modifiers. |
| The search a check opens | `src/features/pricing/check.ts` (+ `elements.ts`, `conditions.ts`) | The build's weights as we count them, the must-haves, the link's conditions left on. Three resistances weighing the same go as the site's one total. |
| Pricing an opened item | `src/features/pricing/useItemPricing.ts` (+ `searches.ts`, `usePriceGuide.ts`, `suggest.ts`) | Which build is in view, the searches tried as rows, the next step, the price taken and why (`PriceBasis`). A row's price is what every page that covers it says, so a click never changes it. A copied page goes to the build whose weights it carries (`buildOfPage`). What shows it is in `pricing/panels/`. |
| What modifiers are worth to a build | `src/features/worth/` | The link's weights beside the evidence (own sales, listings, poe.ninja, meetthemarket.gg), own weights, pairs, the fit to own sales. An estimate from the grade (`estimate.ts`, ≈) shows where no weight does, and is never scored. |
| What unsold stock would go for now, and the price to type next | `src/features/repricing/` (`schedule.ts`, `slide.ts`, `nextPrice.ts`, hooks in `useSlide.ts`) | One schedule (a settings row, drawn from sales) behind every projection and every suggested cut. A cut keeps what it was rounded from (`ExpectedPrice.slid`): write one through `repriceAll`, or roundings add up. Worked out when shown, never stored: the asking price stays as typed. Read it with `usePriceNow` or `useLowEnd`, never by scaling an asking price. |
| When to reprice, and what each time | `src/features/repricing/rounds.ts` (+ `day.ts`, `roundState.ts`, `useRounds.ts`) | A round sets the price for the middle of the wait until the next: that one rule takes along what is nearly due, and before bed what the night would bring. Times stray least from the schedule; the one at bedtime is fixed. "Round", as a batch is a crafting batch. |
| What a craft gives back, and what to craft next | `src/features/returns/returns.ts` (+ `verdict.ts`, `overTime.ts`) | Per item, per hour worked, in hand so long after listing. Whole batches only; unsold stock at the low end of its price now (backtested), never cost alone. The verdict is a rule that can be said in a sentence, with its figures; no score. |
| The summary's views | `src/features/summary/SummaryPage.tsx` | Profit, Returns, Second look, Restock: one question each, an address each. A new panel goes in the view whose question it answers, never folded at the foot of another. |
| Persistence | `src/db/schema.ts`, `src/db/backup.ts` | Dexie. New schema = new `version(n)` block + backup migration step. Never edit an old version. |
| Live whole-table data | `src/db/live.ts` | One Dexie subscription per query, shared by every reader, kept warm 30 s after the last one leaves; dropped (never served stale) after that. |
| Long lists and tables | `src/ui/VirtualList.tsx` | Virtualized against the app's `[data-scroll-root]`; rows measure themselves; `reveal` scrolls to a row by key. |

Mutations live in `*.repo.ts` next to their feature. Components never touch
`db` directly.

## The two-snapshot rule (accounting)

Costs are frozen at craft time (base purchase, each material application).
Revenue is frozen at sale time. Profit is the difference of those frozen
divine figures. Nothing is ever retroactively recalculated. Materials are
valued at opportunity cost (market value when used), not purchase price.

## Testing philosophy

Test behavior, not permutations. Priority: anything that would silently
corrupt data or lie — money normalization, the two-snapshot math, profit,
item parsing, grading, backup round-trip, item matching. Logic gets tests;
UI chrome does not. A test that wouldn't catch a bug the user cares about
should not exist. `npm run check` = typecheck + lint + dead code + tests.
A test waits for a condition (`vi.waitFor`, Playwright's `expect`), never
for a fixed number of milliseconds.

`npm run smoke` (Playwright, headless Chromium, ~6 s, not part of `check`)
drives the real app with mocked prices. `e2e/smoke.e2e.ts` walks the golden
path and asserts the money at each step (an asking price and the sale
against it included), then the toolbox's favorites on another page and the
rail's way back to the batch; it is the only test that sees the friction
budget. `e2e/seed.e2e.ts` covers the one screen whose data comes
from the vendored mod pool. `e2e/scale.e2e.ts` seeds 400 items and checks
the lists stay virtual while a paste still reaches the bottom row, and that
no control sticks out of its row beside the toolbox.
`e2e/tiers.e2e.ts` covers searches under a build, the one-pass listed/price entry, and a
search saved in an old league opening in the selected one;
`e2e/builds.e2e.ts` covers a build's own variant (the spread splitting) and wish list, a variant
from a base search, and a base search added on a variant; `e2e/odds.e2e.ts` a hit estimate and its Craft of Exile simulation round trip;
`e2e/exchange.e2e.ts` the exchange drawer from a toolbox row (cheapest currency, whole-lot orders, a nearby ratio). `e2e/pricing.e2e.ts` weights from a link and the pricing step (suggest, accept, reuse a reading, paste a copied page, the page script on a real listing's markup). `e2e/pairs.e2e.ts` a ring priced only against rings with its pair, a search narrowed on the site, a weight typed on a line; `e2e/searches.e2e.ts` one item for two builds: shared must-haves, a page finding its build, going back to an earlier search; `e2e/worth.e2e.ts` other sites' data and own weights changing every score; `e2e/sales.e2e.ts` sales copied from the trade site, recorded and undone; `e2e/reprice.e2e.ts` a repricing pass over the shelf (suggested, typed, kept, a tab at once, undone, an unpriced item priced, the next round from another page). `e2e/summary.e2e.ts` the summary's views: what to craft next, a craft's returns, the second look by recency and the restock list over a mocked price history. Shared
helpers (mocked prices, an in-game paste) are in `e2e/support.ts`. Run them after any change to a page, a paste
flow or a repo. If a change alters the golden path, change the test in the
same commit. First-time setup: `npx playwright install chromium`.

## Files an agent can read whole

No source file is longer than **400 lines** (`npm run lint:length`, run by
`npm run lint` and the pre-commit hook; it counts physical lines, which is
what a reader pays for). Around that size one read of the file is mostly
relevant to the change in hand; past it, changing one function means
reading three others. When a file approaches the limit, split it by
concern — a stage, a row, a hook, a stylesheet section — into siblings in
the same folder, each with one job and a one-line comment saying what it
is. Never split by line count, and never pad a split with an index file
that re-exports everything.

## Working from long feedback sessions

The user gives feedback as long, transcribed voice notes: one session can
cover one feature or ten, with asides, corrections and repeated words.
That's expected. How to work through one:

1. **Read it all first, then list every request** (including the small
   asides) and every question asked. Drop the transcription noise; keep the
   intent.
2. **Group and sequence.** Turn the list into commits that each do one
   thing. Put **groundwork first**: if the requests land on code that's
   tangled, oversized or untested, refactor it (no behavior change) in its
   own commit before building on it. Splitting a file, extracting a module,
   adding tests around something about to change, or adding tooling are all
   fair game; you don't need to ask.
3. **Prefer the general solution** when a request is an instance of a
   pattern (another league-bearing URL is a row in `links.ts`, not a new
   rewrite; another summary grouping is a case in `grouping.ts`).
4. **Write it down.** A round gets a PRD in `docs/prds/<date>/` (what was
   asked, what was built, what was deferred and why), indexed in
   `docs/README.md`.
5. **Do the maintenance that's due** (below), in its own commits.
6. **Keep velocity.** Every commit leaves `npm run check` passing, so the
   next session starts from green.
7. **Look at what you built.** Screenshot what changed, once it's done.
8. **Summarize, then offer to push.** Say what changed by request, answer
   every question (even ones the code doesn't change), list what was
   deferred, then ask before pushing (which deploys) or deploying.

### Reading the repo within a session

- **Find the owner before opening files.** Most source files start with a
  comment saying what they own: `grep -rn -m1 '^//\|^/\*\*' src --include='*.ts*'`.
  Then read the one file, or the lines around a match. A new file starts
  with one; add one to a file you change that lacks it.
- **Batch.** Independent reads, searches and checks go in one turn.
- **Read check results by exit code.** Run `npm run check` with no pipe;
  `npm run check | tail && next` runs `next` even when the check failed.
- **Screenshots** cost context and stay in it: shoot what changed, once.
- Long PRDs: `grep -n '^#' <file>` gives the map; read the section you need.

## Keeping it easy and safe to change

- **One responsibility per file**, with a comment at the top saying what it
  owns (every file under `src/` has one). A new feature is a new file or folder wired in through its seam,
  rather than a bigger existing file. Files stay under 400 lines (above).
- **Dead code goes in the same change.** When a refactor replaces
  something, delete what it replaced. `npm run dead` (knip; part of
  `npm run check` and the pre-commit hook) fails on unused files, exports
  and packages; TypeScript's `noUnusedLocals`/`noUnusedParameters` catch the
  rest. Drop `export` from a name only its own file uses. Code only tests
  use is dead too: delete it with its test. `npx knip --production` lists
  exports no app code imports; most are internals a test reaches directly
  (fine), but one its own file doesn't use either is dead. Mid-refactor,
  skip the hook's dead-code step for one commit with `PF_ALLOW_DEAD=1`.
- **Types carry the rules.** `strict`, `noUncheckedIndexedAccess`, no `any`
  (Biome errors on it), no non-null `!` without a reason. Data from outside
  (pastes, backups, poe.ninja) is typed at the one place it enters.
- **Hotspots.** [docs/hotspots.md](docs/hotspots.md) lists where change
  concentrates and the sign that would make each spot worth refactoring.
  When a change lands on one, check whether its sign has appeared; if it
  has, refactor first (a groundwork commit), then build.
- **Fix flaky tests when they flake**, in their own commit. A test that
  sometimes fails teaches everyone to ignore failures.

## Maintenance

Four checks recur. Do each when its row in
[docs/maintenance.md](docs/maintenance.md) is over a week old (so several
sessions in a day don't repeat them), then update the row and add a History
line. Each fix is its own commit.

1. **Dependencies:** `npm run audit`. Apply the 30-day rule in
   [docs/security.md](docs/security.md): take a release once it's 30 days
   old, sooner only for a critical or high vulnerability that reaches the
   app. Anything held back goes under Waiting with a revisit date.
2. **Code security review:** the checklist in
   [docs/security.md](docs/security.md), over what changed since the last
   review.
3. **Hotspots:** `npm run hotspots` and [docs/hotspots.md](docs/hotspots.md).
   Has a watched spot's sign appeared? Has a file grown, or been touched in
   most recent commits? Is there a new spot? Refactor where the sign has
   appeared (no behavior change), and update the watchlist.
4. **Dead code:** `npm run dead` runs in every check; the row records
   anything kept on purpose.

Name the exact version (`npm install vite@8.4.0 --save-exact --package-lock-only`,
then put the `^` back): a range takes the newest release, not the baked one.

Dependency updates on Windows: if the user's `npm run dev` or `wrangler dev`
is running, node_modules is locked (EBUSY). Resolve the lock with
`npm install --package-lock-only`, verify in a scratch `git worktree` with
`npm ci`, commit, and tell the user to run `npm ci` once their servers stop.
npm 10.9 can crash resolving Vitest's peers ("edgesOut"); npm 11 resolves it
(`npx npm@<a baked 11.x> install --package-lock-only`), but its lock can lack
entries npm 10 needs, and Cloudflare installs with **npm 10.9.2**. So finish
every dependency change with `npx npm@10.9.2 install --package-lock-only`, then
`npx npm@10.9.2 ci --dry-run`, which must exit 0: `npm run check` can't see this.

## Dependencies

Infrastructure uses mature libraries; visuals (charts, controls, icons) are
our own code. Adding a dependency needs a row here with a one-line reason.

| Dependency | Why |
|---|---|
| React, react-dom | UI |
| Dexie, dexie-react-hooks | IndexedDB with versioned schemas and live queries |
| @tanstack/react-virtual | Virtualized lists and tables (`ui/VirtualList.tsx`) |
| Vite, @vitejs/plugin-react, TypeScript | Build and types |
| Vitest, fake-indexeddb (dev) | Unit tests, Dexie in Node |
| Biome (dev) | Lint and format (TypeScript 7 rules out typescript-eslint) |
| @playwright/test (dev) | The e2e smoke tests in headless Chromium |
| knip (dev) | Unused files, exports and packages (`npm run dead`) |
| Wrangler (dev) | Deploys the Worker and its assets; `cf:dev` runs it locally |

## Versions and deploys

The version in `package.json` shows in the rail under the app's name and in
Settings → About; the commit it was built from is on the rail's hover. Bump
it in the last commit of a round: MINOR for new or changed behavior, PATCH
for fixes only, and tag that commit `vX.Y.Z`. **Pushing to `main`
deploys:** Cloudflare builds the repo and publishes the Worker.
`npm run deploy` does the same from this machine. Both are outward-facing:
ask first.

## Commands

| Task | Command |
|---|---|
| Dev server | `npm run dev` (http://localhost:5173) |
| Everything before a commit | `npm run check` (typecheck, Biome, file length, knip, Vitest) |
| End to end, headless | `npm run smoke` (port 5175, mocked prices) |
| Format and fix lint | `npm run lint:fix` |
| Unused code | `npm run dead` |
| Dependency advisories and updates | `npm run audit` |
| Where change concentrates | `npm run hotspots` |
| Production build, measured | `npm run build && npm run preview` |
| Deploy (ask first) | push to `main`, or `npm run deploy` |

## Before you commit

- `npm run check` passes (the pre-commit hook runs lint, file length and
  dead code).
- Page, paste-flow or repo changes: `npm run smoke`, and look at what
  changed.
- Behavior that matters gets a test where it lives (see Testing philosophy).
- Commit messages say what changed and why.

## Look and feel

Reference: **PoE Overlay II**. Anti-reference: **Awakened PoE Trade** (generic
app bolted onto a game). Concretely: warm near-black backgrounds, layered inset
panels inside gold-framed containers with corner flourishes, gold small-caps
serif headings (Cinzel), the game's colours for rarity and modifier text,
green/red semantic numbers, currency always as its orb icon inline, pill
badges for labeled values, expandable rows with hover actions, left icon rail.
Ornament goes on containers and headings; data tables stay clean and dense.
Everything is in `src/app/theme/` — one sheet per concern, imported by
`theme.css` in cascade order; add tokens to `theme/tokens.css`, not ad-hoc
colours.

## Stack fixed points

React 19 SPA (not Next), Vite 8, TypeScript 7 (native), Biome for lint and
format (enforced — `typescript-eslint` cannot run on TS 7), Vitest, Dexie.
Static deploy; the only server piece is the thin Worker proxy.

## Docs

PRDs go in `docs/prds/<YYYY-MM-DD>/<slug>.md` with frontmatter (`title`,
`created` with time, `status`, `builds-on`/`supersedes`). Unscheduled ideas go
in `docs/ideas/`. Add every new document to the table in `docs/README.md` and
update a PRD's `status` when it ships. The living records:
[docs/maintenance.md](docs/maintenance.md) (recurring checks, what's
waiting), [docs/hotspots.md](docs/hotspots.md) (where change concentrates),
[docs/security.md](docs/security.md) (what protects the data, the review
checklist).

## Out of scope for v1

Automated capture from the game, material acquisition-cost tracking (design
must not preclude it), market price history, roll quality within a tier,
build-level modifier interactions, multi-user, automated trade actions.
