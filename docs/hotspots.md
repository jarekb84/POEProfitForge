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
| `domain/entities.ts` (309 lines, 25 of the last 80 commits, top of the ranking) | Every record's shape, by design the file each feature touches. Item accounting moved out to `domain/item.ts`. | It passes 400 lines, or one round adds fields to three or more entities. | One file per aggregate in `domain/` (crafts/variants/builds, batches/items, snapshots), importers pointing at each; no re-exporting index. |
| `features/grading/grade.ts` (361) | The pure grader: candidates, matching, class counts, fingerprint. Tests are already split by concern (`grade.slots`, `grade.implicit`). | A new kind of line to credit (desecrated, essence), or 400 lines. | Candidate building (`candidatesOf` and the slot/implicit rules) in its own module beside it; `grade.ts` keeps matching and the result. |
| `domain/item-text/parse.ts` (368) | One pass over the paste's sections; one function per section kind. | A new section kind, or the next game patch changes the text format. | One reader per section kind beside it; `parse.ts` keeps splitting and dispatch. |
| `features/builds/TierRow.tsx` (363) | A search's row at rest, its count/price entry, and the editor row. | The next column or another editable field. | The editor row (`TierEditor`) in its own file. |
| `app/theme/features.css` (353) | "One short block per screen or control." | 400 lines. | Split by screen into `theme/` siblings (summary, variants, notes), imported in cascade order by `theme.css`. |
| `ui/primitives.tsx` (306, 10 commits) | Small shared components. Date helpers moved to `ui/time.ts`. | A new primitive over ~50 lines. | That primitive in its own file in `ui/`. |
| `features/items/ItemView.tsx` (319, 10 commits), `ItemDossier.tsx` (211, 13) | How an item reads at rest and in full. | A third view of an item, or the dossier gains a section. | One component per section of the dossier; shared tier/affix formatting in one module. |
| `features/variants/VariantCard.tsx` (184, 14 commits) | The "still profitable?" card; small, but each round edits it. | It gains another editable block. | One component per block, the card only laying them out. |
| `features/summary/SummaryPage.tsx` (270), `grouping.ts` (86) | The page lays out; grouping and labels are pure in `grouping.ts`. | A new grouping, or a new panel. | A grouping is a row in `grouping.ts`; a panel is a component beside the page. |
| `features/batches/CraftingStage.tsx` (303, 9 of the last 60 commits, second in the ranking) | Filters, bulk apply, the paste box and its four states (idle, armed result, armed new base, unmatched), the rows. The craft-time panel moved to `CraftTimePrices.tsx`. | Another paste-box state or another bulk action. | The paste box and its messages in `BatchPasteBox.tsx` beside `useResultPaste`; the stage only lays out. |
| `ui/money.tsx` (322) | Every money renderer (`MoneyText`, `MoneyAsPaid`), the currency picker and `MoneyInput`. | 400 lines, or another renderer. | The picker and `MoneyInput` in `ui/moneyInput.tsx`; `money.tsx` keeps the renderers. |
| `db/schema.ts`, `db/backup.ts` | One `version(n)` block and one migration step per schema change, by design. | Never on its own; it's the seam. | Nothing. |

## History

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
