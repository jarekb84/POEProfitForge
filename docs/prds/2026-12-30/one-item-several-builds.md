---
title: One item, several builds — a search is a row
created: 2026-12-30 16:30 CST
status: implemented (1.25.0)
source: two voice notes while finishing batch 15's gloves for three builds, with screenshots; the backup of 2026-12-30
builds-on: docs/prds/2026-12-29/result-and-price.md
---

# One item, several builds

Gloves with projectile levels suit a Deadeye, an Acolyte and an Infiltrator, each with weights of its own. Pricing one pair for
three builds showed what one build had hidden.

## What was asked, what was built

| Asked | Built |
|---|---|
| Buttons run out of the box | A long reason could stretch it. Nothing can now |
| The Infiltrator's check left out the selected must-haves | They were kept per build, and only the one in view was shown. They belong to the item now, and every build's check asks for them |
| Lines jump after a paste; which results are for what? | Builds keep their place. A page goes to the build whose weights its search carries, whichever button was pressed |
| The weights: whose are they? | The builds sit over the Weight column; the lit one is whose weights show |
| Tie a result set to what was asked for, several per item | A table: each search a row, with its must-haves, matches, the cheapest as good, what to ask. A click goes back to it |
| Cold resistance weighs nothing | It did for the build in view, whose link from Dec 23 has no resistance. For the other three it counted; the strip says whose weights they are |
| Fire, cold and lightning as one total, by itself | When a link weighs them the same (within 2%) the search asks for the site's total and has room for two more. When it doesn't, all three stay |
| meetthemarket in the result | The MM column. It changes no score |
| Weights should influence the grade | Looked into twice, with a backtest: [no](../../ideas/grade-and-weight.md). The grade fills in where no weight says, as an estimate (≈) outside the score |
| A deeper look at the design of the projected section | Below |

## Found on the way

- **Rivals were hidden.** A listing with the name of one of the user's items was taken for that item. Names repeat: of 105 such
  listings 12 were. They are told apart by their modifiers now, so some suggestions change.
- **A property added on the site was ignored.** With "3+ sockets" added, the page priced the item as if nobody minded sockets. The
  row names it now, and that page speaks only for that search.

## The design

Four structures were weighed: tidying the two lists, a table of searches, searches as columns on the modifiers, a tab per build.
The table won. Of 31 rings checked more than once the narrowest search priced higher than the widest on 29, about 1.9 times: what
is asked for moves the price. The second build of Damnation Vise returned the same six listings. So the search is the row, the
build a word on it. Columns on the modifiers compare three against four must-haves better still, but break past three searches at
570 px. Tabs make the least important thing the main one.

Dropped: why a page gives no price, in sentences; "Pairs alone"; "Rivals: none of 0"; "Asked, as suggested".

One departure from the proposal: a row's price is read off every page that covers its search, not its own alone. So a click never
changes it, and a page read for one item still prices the next.

## Open

- **Which build to check.** The one it scores highest for is a rough rule: scores are by each build's own weights. The median captured
  pair scores 316 for the Infiltrator and 215 for the Deadeye. A place among the captured gloves would be fairer; there are 220, picked by
  score and price.
- **Weights off a stripped character** overstate what its gear gave: the Infiltrator's accuracy (0.235) and dexterity (1.57).
- Estimates don't move a price until sales say they should: the idea page has the bar.
- ~~Regrading on the Modifiers tab takes sold items along.~~ Fixed in 1.25.1: it was decided on 2026-12-23 that they keep their grade.
