# Hotspots

Places that are fine today but are where change concentrates, each with the
sign that would make a refactor worth its cost. An abstraction pays when the
same change keeps landing in several places for the same reason; until then
a little repetition is cheaper than a wrong abstraction. Review this list
when [maintenance.md](maintenance.md) says it's due, or when a change lands
on one of these files.

Measure before deciding: `npm run hotspots` ranks files by recent commits ×
size (`-- --last 80 --top 20` to widen it).

## Watchlist

| Where | Today | Act when | Then |
|---|---|---|---|
| `domain/craft.ts` (258), `domain/batch.ts` (126), `domain/snapshot.ts` | Every record's shape, one file per aggregate since 2026-12-22. | One passes 400 lines. | A build's weights and ladder in a file of their own first. |
| `features/grading/grade.ts` (361) | The pure grader: candidates, matching, class counts, fingerprint. Tests are already split by concern (`grade.slots`, `grade.implicit`). | A new kind of line to credit (desecrated, essence), or 400 lines. | Candidate building (`candidatesOf` and the slot/implicit rules) in its own module beside it; `grade.ts` keeps matching and the result. |
| `domain/item-text/parse.ts` (368) | One pass over the paste's sections; one function per section kind. | A new section kind, or the next game patch changes the text format. | One reader per section kind beside it; `parse.ts` keeps splitting and dispatch. |
| `features/builds/SearchesPanel.tsx` (207), `TierRow.tsx` (206) | The panel lays out builds and their searches; the row, its editor (`TierEditRow.tsx`) and the count/price entry (`searchReading.tsx`) are apart. | Another editable thing per build beside its name, wish list and weights. | One component per build section, holding its own open/editing state. |
| `features/pricing/useItemPricing.ts` (170), `SearchTable.tsx` (270) | Pricing an opened item: the hook decides (the build in view, the searches, the next step), the table, the build strip and the check buttons show it. `PriceGuidePanel.tsx` (84) only lays out (2026-12-30). | Another state a search can be in, or another next step. | The states of a row as one pure function in `searches.ts`, the table only wording them. |
| `app/theme/features.css` (244) | "One short block per screen or control." The toolbox went to `theme/toolbox.css`, the summary to `theme/summary.css` (2026-12-17). | 400 lines, or a screen with three or more blocks in it. | That screen in its own `theme/` sibling (variants, notes next), imported in cascade order by `theme.css`. |
| `ui/primitives.tsx` (306, 10 commits) | Small shared components. Date helpers moved to `ui/time.ts`. | A new primitive over ~50 lines. | That primitive in its own file in `ui/`. |
| `features/items/ModLine.tsx` (156), `ItemDetail.tsx` (191), `ItemDossier.tsx` (302), `CaptureHistory.tsx` (331) | The item in full, a column for each thing known of a modifier (grade, weight, must-have); the opened item around it: story left, result and price right. Names and pills are `ItemView.tsx` (112) since 2026-12-29. | Another column on a modifier (there are four), or the dossier takes on another job. | Columns as a list (heading, cell, total) that `ModLine` and the sums both read; the dossier's outcome line in a file of its own. |
| `features/variants/VariantCard.tsx` (229, 15 commits), `VariantDetail.tsx` (121) | The card and the opened variant; small, but each round edits them. Cost and odds are one component (`VariantCost.tsx`), plans another, the base-search bar a third (`VariantBaseSearches.tsx`, 2026-12-19). | It gains another editable block. | One component per block, the card only laying them out. |
| `features/repricing/RepriceView.tsx` (217) | The shelf, which kind is open and the writes of a pass. What is due, the columns, the tabs, the tile and the unpriced items are apart. | Another action on a whole tab, or a filter. | The writes of a pass in a hook beside it. |
| `features/summary/SummaryPage.tsx` (180), `ProfitView.tsx` (120), `grouping.ts` (86) | The page picks the view, the craft and the league; each view is a component (`ProfitView`, `features/returns/`, `ReviewPanel`, `features/restock/`), time spent (`features/timing/`) under the returns. Grouping, labels, review lists and speed are pure beside them. | A fifth view, or a view with a third panel. | Views as a list that carries its component, so the page only looks one up. |
| `features/batches/CraftingStage.tsx` (329) | Filters, bulk apply, the paste box and its four states (idle, armed result, armed new base, unmatched), the rows. The craft-time panel moved to `CraftTimePrices.tsx`, the rows' shared columns are `CraftColumns.tsx` (2026-12-29). | Another paste-box state or another bulk action. | The paste box and its messages in `BatchPasteBox.tsx` beside `useResultPaste`; the stage only lays out. |
| `ui/money.tsx` (334) | Every money renderer (`MoneyText`, `MoneyAsPaid`), the currency picker and `MoneyInput`. | 400 lines, or another renderer. | The picker and `MoneyInput` in `ui/moneyInput.tsx`; `money.tsx` keeps the renderers. |
| `db/schema.ts`, `db/backup.ts` | One `version(n)` block and one migration step per schema change, by design. | Never on its own; it's the seam. | Nothing. |
| `features/pricing/` (35 files, tests included; `panels/` 16) | Reading pages, scoring, suggesting, and the panels showing them. What modifiers are worth is its own feature, `features/worth/` (2026-12-23). | A second market source. | The reading of pages (`readPage`, `coverage`, `offers`, `marketView`) in a folder of its own. |

## History

- **2027-01-01, repricing.** `InventoryPage.tsx` was about to gain a view: its table left for `StockTable.tsx` first, and its tabs
  became addresses. `summarize()` takes what stock would go for now, so a projection can't be shown by mistake at the full price.

- **2026-12-31, returns.** The summary's sign (a new panel) appeared: its page became four views first, `ProfitView.tsx` out of it.
  The median, written three times, is `domain/stats.ts`.

- **2026-12-30, maintenance.** The 16 panels of `features/pricing/` moved to `panels/`, as its row asked. Narrow layouts had
  grown as `@media` rules about the window, which the toolbox makes wrong: they are `@container page` now.

- **2026-12-30, one item, several builds.** A fourth column was the sign for `ItemDetail.tsx`: `ModLine.tsx` came out first. The dossier was
  deciding what to do next about a price as well as laying out the item: that is `useItemPricing.ts`. Four small panels went, three came.

- **2026-12-29, the result picks its rivals.** `ItemView.tsx` (332) was about to take the must-haves: the item in full
  went to `ItemDetail.tsx` first. The dossier's outcome line is a component of its own in the same file.

- **2026-12-23, score at home.** The price ladder (readings on the build) and the captured pages said the
  same thing twice. The ladder is no longer written or read; `marketView.ts` reads the pages.

- **2026-12-23, what beats an item.** `PriceGuidePanel.tsx` was about to gain a section, its sign: `BuildLine.tsx`
  came out. `useWidth` left `ScoreChart.tsx` for `ui/` with its second user. `ItemView.tsx` grew to 356
  showing points beside grades; the item's one-line pieces (title, pills) are what would move next.

- **2026-12-22, weighted pricing.** Three signs had appeared and went first: one round adding fields to
  builds, searches, batches and asking prices split `domain/entities.ts` per aggregate; the search editor left
  `TierRow.tsx`; the dossier, about to gain the price guide, gave its materials to `MaterialsApplied.tsx`. The
  stage pill, worked out in two places, is `StagePill` in `BatchMeta.tsx`.

- **2026-12-17, pricing pass and time spent.** No sign appeared. The sale's
  three amount cells became `ui/AmountCells.tsx` before the projected price
  took the same shape (groundwork commit). `CraftingStage.tsx` grew 12 lines
  for "price the next row" (no paste state, no bulk action); the summary's
  new panel is a component beside the page, as its row says.
- **2026-12-17.** `features.css` had reached 360 lines and its sign (the
  next summary block) arrived with the restock list: the summary's rows,
  sell-through and item tables moved to `theme/summary.css` first.
- **2026-12-15.** Before this round's summary work, the headline tiles left
  `SummaryPage.tsx` for `SummaryTiles.tsx` and a group's item table left
  `GroupRow.tsx` for `ItemTable.tsx` (the page and the row were each about to
  gain a panel or columns). The price toolbox moved from `batches/` to
  `prices/PriceToolbox.tsx`, rendered by the app shell; a page adds sections
  through `prices/toolboxPage.ts`. The three-currency cells became one
  component (`prices/PriceColumns.tsx`) at their third use.

- **2026-12-13.** `CraftingStage.tsx` reached 339 lines and the top of the
  ranking: its craft-time price panel left for `CraftTimePrices.tsx` before
  that panel grew the variant's material editing. The material styles left
  `theme/misc.css` for `theme/materials.css`. `CraftingStage` and
  `ui/money.tsx` joined the watchlist.

- **2026-12-06, the first review.** Item accounting left
  `domain/entities.ts` for `domain/item.ts`; the date helpers left
  `ui/primitives.tsx` for `ui/time.ts` (and `shortDate` builds its formatter
  once); the summary's grouping left `SummaryPage.tsx` for
  `summary/grouping.ts`. knip found 51 exports used only in their own file
  and 12 declarations nothing used.
