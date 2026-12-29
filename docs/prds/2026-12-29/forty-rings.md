---
title: Forty rings — a faster batch page, honest counts, and what batch 17 says about the omens
created: 2026-12-29 11:40 CST
status: implemented (1.23.0); the row drawings were answered in result-and-price.md (1.24.0)
source: a voice note the morning after batch 17; the 2026-12-29 16:53 backup (40 rings, 21 sold)
builds-on: docs/prds/2026-12-28/weights-from-own-sales.md, docs/prds/2026-12-28/evidence-like-with-like.md
---

# Forty rings

## What was asked, what was built

| Asked | Answer or change |
|---|---|
| Pasting drags at 40 items | Fixed: 1.5 s to about 0.2 s. It was the captured market, not the icons (below) |
| Pricing reorders the rings | Pricing keeps the batch's order; "Best first" is a button, remembered |
| Totals on a sales import | Revenue, cost and profit of the sales it recorded |
| Fewer decimals on the profit chart | Whole from 10 up, one below; the hover has the rest |
| Prefix or suffix on "What modifiers are worth" | A sortable column. Blank: not rolled on the craft's commonest base |
| Is Omen of Dextral Crystallisation worth it? | Yes (below) |
| Do meetthemarket and worn-by feed the weights? Should they? | No, and no (below). The meetthemarket column was wrong and is fixed |
| Is 1.5 right for the two manas? Other pairs? | It is as good as any from 1 to 2. No other pair is proven (below) |
| Change the pricing calculation? | No (below) |
| Subtle design changes, and mockups of larger ones | Craft row tweaks shipped; see the end |

## Why pasting was slow

Each dossier that opened scored every captured listing against every captured page: 1,824 listings, 147 pages, 1.4 s, on every paste.
It grows with pages kept, not with the batch. Now worked out once per set of pages and shared (`useBuildMarkets.ts`), with a listing's stats
and a page's filters counted once. The offers are identical on this backup. After a new results page the work is still done once, about 0.4 s.
Still about 0.16 s from a material click to its count: the whole item table (12 MB) is read again after each write.

## meetthemarket counts

The site writes "10k+ items"; the script kept the digits, 10. Four of six ring pages were affected, and every common modifier read 45 to 64 times.
Script 1.1.0 keeps the cut-off; readings copied before are read as 10,000 or more. The line is the 90th percentile, so the most such a modifier
can be is known, and shown with "≤". Flat mana: at most 0.92.

## Batch 17: the essence and the omens

40 rings, 40.2 div in, 191.6 out from 21 sold. Before the essence 39 had two prefixes and three suffixes, one had the essence before its first paste.
The essence takes one of five at random: 9 lost the T1 flat mana (one rolled a T7 back), 10 the other prefix, 20 a suffix.

| | Went for (unsold: 70% of the ask) | With the Crystallisation omen, estimated |
|---|---|---|
| 9 that lost flat mana | 5 div | 62 div |
| 10 that lost the other prefix | 94 | 95 |
| 20 that lost a suffix | 183 | 186 |

Estimated by taking each suffix in turn, refilling it with every suffix rolled this league, and pricing the score off 56 own sales (batches 14, 16, 17).
Other price fits give 66 to 79 for the first row. The omen costs 0.40 div (6.6 chaos at 16.4 to the divine), 16 for 40; the gain is 1.5 a ring, 61 for 40. Net about 45.
Least gain where the suffixes are poor before the essence: under a score of 370, 0.6 a ring.

Omen of Dextral Exaltation: without it (batches 5 to 16) 82 of 102 rings had three prefixes before the essence, where it takes flat mana one time in three and
Crystallisation can't be used at all. Rings at 700 or more: 45% in batch 17, 43% in batch 16.

Divines on the essence's roll: 4, 5 or 6%, a third each. One point is worth about 1.47 times the price. Rolling until 6 costs 3 div on average, so it pays from
4% on a ring worth 3 or more, from 5% on one worth 6.5 or more. Each roll is a fresh one in three: Dragon Band's 11 were bad luck (under 2%), not a bad bet.
The other rolls move too, which this leaves out.

## Pricing, checked

- **Suggestions:** the typical miss was 1.20 times (batch 16: 1.17). A curve through own sales alone misses by 1.70, the two averaged by 1.38. Left as is.
  Asks follow the suggestion, so this flatters it.
- **Weights:** the fit offers no change on 117 sales. Of two rings from batch 17 the dearer scores higher 84% of the time, and the weights were set before it.
- **The pair:** times 1, 1.5 and 2 order own sales alike (0.801, 0.806, 0.803). Rings with both are only compared with rings with both, so it hardly matters.
- **Other pairs:** 54 could be tested on 184 own sales; the strongest is 2.0 standard errors, what chance gives. Listings show many, some over 5, but contradicting ones:
  pages come from searches that asked for some modifiers, which makes pairs of its own. Nothing to add; test again at about 400 sales.
- **meetthemarket and worn-by as a nudge to the weights:** tried at several strengths. Own sales were ordered the same or worse each time (0.806 now; 0.785 and 0.758
  at full strength). Every buyer's rings aren't this build's, and worn-by says what is affordable. They stay hints.
- **How fast to cut:** of 34 sales at 5 div or more with exact times, 20 went within 12 hours, on average 10 to 17% under the first ask. The 12 that took over a day
  went for about half of it.

## The craft row

Shipped (`CraftColumns.tsx`, `theme/craft.css`): grade, score, each material, cost and asking price at the same place on every row; the name over its base; unused
materials grey until the row is pointed at, still one click in the same spot; the opened row without its second cost line and second Scrap, its materials under the
result. At 1600 wide with the toolbox open and this plan's 11 materials: rows 70 to 50 px, two lines of materials to one, the opened row 919 to 764 px.
A plan of three materials gets rows 8 px taller. From 12 materials, or with a one-off on top of 11, a second line is back.

Larger redesigns, drawn. The user chose a hybrid of the first ([result-and-price](result-and-price.md)):

- **[Ledger](craft-row/ledger.png)** (recommended): each material's icon and price once, in a header that stays in view; rows hold only counts, 32 px each. No extra clicks;
  an unused cell is a dot, so you read up to the header or hover.
- **[Workbench](craft-row/workbench.png)**: a slim list with the chosen item always open beside it, materials as named buttons. One more click per change of item.
- **[Triage](craft-row/triage.png)**: rows grouped by what they need next, with their three best modifiers. Unused materials hide until the row is pointed at.

## Not built

- **A pair finder in the app.** It would show nothing today, for the reason above.
- **A faster click on a material:** reading only the changed item means replacing the shared whole-table read. Worth it if 0.16 s is felt.
