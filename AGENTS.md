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
- Record a sale: find item, type amount, pick currency, Enter. Snapshot is
  automatic, pre-filled, editable.
- No dropdown that searches a large catalogue for something used every time.
  Frequently-used things are pre-scoped by the variant.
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
| Currency → divine normalization & money formatting | `src/domain/money.ts` | `FrozenMoney` carries the snapshot id. `formatDivine` picks the denomination; never show `0.01 div`. `<MoneyText>` is the only renderer. |
| Item text parsing | `src/domain/item-text/parse.ts` | Tiers/affixes come from Advanced Mod Descriptions in the paste, not from a database. |
| Modifier / base / currency knowledge, trade links | `src/knowledge/index.ts` | Vendored EE2 data (`src/knowledge/vendor/ee2`, pinned commit in `VERSION.json`, MIT). Re-pull with `npm run vendor:data`. Never fetch at runtime. |
| What can roll on a base (mod pools, family tier counts) | `src/knowledge/modpool.ts` | Vendored RePoE poe2 export (`src/knowledge/vendor/repoe`, pinned). Re-pull with `npm run vendor:repoe`. Loaded in the background at startup (`knowledge/ready.ts`) — grading needs it to place an implicit against the base's affix ladder. |
| Market prices | `src/features/prices/source.ts` (+ `poeNinja.ts`) | Same-origin `/proxy/*`: the app's own Cloudflare Worker (`worker/`, `wrangler.toml`) deployed, Vite's dev proxy locally. Swap sources here only. |
| Price snapshots | `src/features/prices/snapshot.repo.ts` | Every frozen figure points at a snapshot. Refreshing never rewrites the past. |
| Grading | `src/features/grading/grade.ts` (+ `weights.ts`) | Pure, explainable, fingerprinted by `rulesVersion`; re-grading is explicit. The numbers (class points, tier factors, multipliers) are one global settings row, never per craft. |
| Which wish list grades an item | `src/features/grading/rules.ts` (`rulesFor`, writes via `wishlist.repo.ts`) | The variant's build's own list when it has one, else the craft's. Never read `craft.desiredMods` to grade. |
| What a variant reads from its build and base | `src/features/builds/bound.ts` | Base search links and base price, read live — never copied onto the variant. A variant naming a base search (`baseSearchId`) is priced by that search only, never by another base of its build. |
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
should not exist. `npm run check` = typecheck + lint + tests.

`npm run smoke` (Playwright, headless Chromium, ~6 s, not part of `check`)
drives the real app with mocked prices. `e2e/smoke.e2e.ts` walks the golden
path and asserts the money at each step; it is the only test that sees the
friction budget. `e2e/seed.e2e.ts` covers the one screen whose data comes
from the vendored mod pool. `e2e/scale.e2e.ts` seeds 400 items and checks
the lists stay virtual while a paste still reaches the bottom row.
`e2e/tiers.e2e.ts` covers searches under a build and the one-pass listed/price entry;
`e2e/builds.e2e.ts` covers a build's own variant (the spread splitting) and wish list, and a variant
from a base search; `e2e/odds.e2e.ts` a hit estimate and its Craft of Exile simulation round trip. Shared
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
update a PRD's `status` when it ships.

## Out of scope for v1

Automated capture from the game, material acquisition-cost tracking (design
must not preclude it), market price history, roll quality within a tier,
build-level modifier interactions, multi-user, automated trade actions.
