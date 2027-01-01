# Docs

- `prds/<YYYY-MM-DD>/` — product requirement documents, one folder per day they
  were written. Every PRD starts with frontmatter: `title`, `created` (date and
  time), `status`, and what it builds on or supersedes. Update `status` when a
  PRD is implemented.
- `ideas/` — explorations and potential features that are not scheduled. Same
  frontmatter; `status: idea`.
- `research/` — craft research reports written by the `poe2-craft-research`
  skill (`.claude/skills/`), one per build run: `<YYYY-MM-DD>-<ascendancy>-<skill>.md`,
  `status: research`. Not indexed below; they're working notes, not specs.

## Index

| Date | Document | Status |
|---|---|---|
| 2026-09-17 | [Craft Profitability Tracker — original PRD](prds/2026-09-17/craft-profitability-tracker.md) | implemented (first pass) |
| 2026-09-18 | [Feedback round 1 — first hands-on pass](prds/2026-09-18/feedback-round-1.md) | implemented |
| 2026-09-18 | [Feedback round 2 — first real batch](prds/2026-09-18/feedback-round-2.md) | implemented |
| 2026-09-18 | [Idea: automatic modifier desirability](ideas/automatic-modifier-desirability.md) | idea |
| 2026-09-19 | [League support — the league as a first-class dimension](prds/2026-09-19/league-support.md) | implemented |
| 2026-09-19 | [Craft tags — build, skill, ascendancy, slot](prds/2026-09-19/craft-tags.md) | proposed — needs thought |
| 2026-09-19 | [Currency display — anchors and denominations](prds/2026-09-19/currency-display.md) | implemented |
| 2026-09-19 | [Feedback round 3 — rings, catalysts and re-pasting](prds/2026-09-19/feedback-round-3.md) | implemented |
| 2026-09-21 | [Modifier classes — premium, good, okay, filler, trash](prds/2026-09-21/modifier-classes.md) | implemented |
| 2026-09-23 | [Feedback round 4 — daily summary, in-place materials, speed](prds/2026-09-23/feedback-round-4.md) | implemented |
| 2026-09-24 | [Idea: craft odds and expected value](ideas/craft-odds-and-expected-value.md) | idea |
| 2026-09-26 | [Outcome tier groups and market depth](prds/2026-09-26/outcome-tier-groups-and-market-depth.md) | implemented; groups are builds now |
| 2026-09-26 | [Builds — searches, variants and wish lists per build](prds/2026-09-26/builds.md) | implemented (first pass) |
| 2026-09-27 | [Feedback round 5 — summary columns, score buckets, stock age](prds/2026-09-27/feedback-round-5.md) | implemented |
| 2026-09-27 | [Feedback round 6 — hit estimates, variants from bases, score distribution](prds/2026-09-27/feedback-round-6.md) | implemented |
| 2026-12-06 | [League-week prep — links that follow the league, versions, branding, maintenance](prds/2026-12-06/league-links-and-maintenance.md) | implemented |
| 2026-12-13 | [Money as paid, one-offs from the row, a price toolbox](prds/2026-12-13/money-as-paid-one-offs-and-price-toolbox.md) | implemented |
| 2026-12-13 | [League-only materials (Forgemarks & Bloodmarks), and the one-off popover](prds/2026-12-13/league-materials-and-one-off-popover.md) | implemented |
| 2026-12-15 | [The toolbox everywhere, prices on the plan, expected sale prices](prds/2026-12-15/toolbox-everywhere-expected-prices.md) | implemented |
| 2026-12-15 | [Sales worth a second look, pastes you can trust, the toolbox at the edge](prds/2026-12-15/sale-speed-review-and-trustworthy-pastes.md) | implemented |
| 2026-12-15 | [Projections as ranges, one word for the asking price, toolbox quantities](prds/2026-12-15/projected-ranges-and-toolbox-quantities.md) | implemented |
| 2026-12-15 | [Idea: which currency to buy in](ideas/which-currency-to-buy-in.md) | superseded by the currency exchange (2026-12-16) |
| 2026-12-16 | [What the unsold stock may still make, "proj", a batch's variant changed after the fact](prds/2026-12-16/remaining-projection-and-batch-variant.md) | implemented |
| 2026-12-16 | [The currency exchange: which currency to buy in, what order to put up](prds/2026-12-16/currency-exchange.md) | implemented |
| 2026-12-17 | [The currency exchange after a day's use: the game's ratio, the batch, a buy order read at a glance](prds/2026-12-17/currency-exchange-revisions.md) | implemented |
| 2026-12-17 | [Restocking from what crafting used, and "worth a second look" by recency](prds/2026-12-17/restock-and-recent-second-looks.md) | implemented |
| 2026-12-17 | [A faster pricing pass, a price check, time spent per phase, the variant you're working in](prds/2026-12-17/pricing-flow-price-check-and-time-spent.md) | implemented |
| 2026-12-19 | [Inventory filters that follow the tab, a variant's base searches on its build, small fixes](prds/2026-12-19/filters-base-searches-and-small-fixes.md) | implemented |
| 2026-12-22 | [Idea: pricing high-value items, and where AI can help](ideas/pricing-high-value-items.md) | idea |
| 2026-12-23 | [Weights from your own sales](ideas/weights-from-your-sales.md) | idea |
| 2026-12-23 | [Pricing, v2 — let the site fetch, let Profit Forge judge](ideas/pricing-v2.md) | partly built (1.17.0) |
| 2026-12-23 | [Score at home — own weights, evidence, captured listings, browser scripts](prds/2026-12-23/score-at-home.md) | implemented (1.17.0) |
| 2026-12-23 | [Pairs price pairs — must-haves, checks in our own score, weights set on the item](prds/2026-12-23/pairs-price-pairs.md) | implemented (1.18.0) |
| 2026-12-23 | [What the extras are worth — few rivals, near misses, and a row that fits](prds/2026-12-23/what-the-extras-are-worth.md) | implemented (1.19.0) |
| 2026-12-23 | [Sales from the trade site — exact times, recorded in one paste](prds/2026-12-23/sales-from-the-trade-site.md) | implemented (1.20.0) |
| 2026-12-28 | [Evidence compares like with like — and what batch 16 and the gloves taught](prds/2026-12-28/evidence-like-with-like.md) | implemented (1.21.0) |
| 2026-12-28 | [Weights from your own sales, and what a price was compared with](prds/2026-12-28/weights-from-own-sales.md) | implemented (1.22.0) |
| 2026-12-29 | [Forty rings: a faster batch page, honest counts, and what batch 17 says about the omens](prds/2026-12-29/forty-rings.md) | implemented (1.23.0) |
| 2026-12-29 | [The result picks its own rivals: headings on the rows, one place for a modifier](prds/2026-12-29/result-and-price.md) | implemented (1.24.0) |
| 2026-12-30 | [One item, several builds: a search is a row](prds/2026-12-30/one-item-several-builds.md) | implemented (1.25.0) |
| 2026-12-30 | [Should a build's weights change the grade?](ideas/grade-and-weight.md) | decided: side by side, gaps estimated (1.25.0) |
| 2026-12-30 | [Idea: compare rivals by every modifier, not only the weighted ones](ideas/compare-rivals-by-a-full-score.md) | parked: no option clearly better |
| 2026-12-31 | [Returns: profit per item, per hour and how soon; what to craft next](prds/2026-12-31/returns-and-craft-next.md) | implemented (1.26.0) |
| 2027-01-01 | [Numbers and modifier colours as in-game](prds/2027-01-01/numbers-and-colours-as-in-game.md) | implemented (1.26.1, flavour text 1.26.2) |
| 2027-01-01 | [Prices that slide, a repricing shelf, and returns over time](prds/2027-01-01/repricing.md) | implemented (1.27.0, after use 1.28.0 and 1.29.0) |
| 2026-12-22 | [Weighted pricing — build weights, a price ladder, a pricing step](prds/2026-12-22/weighted-pricing.md) | shipped (1.14.0) |
| 2026-12-23 | [What beats an item — whole trade pages, a plot, each modifier's worth](prds/2026-12-23/competition-and-modifier-worth.md) | shipped (1.15.0) |

## Living records

Kept current by the recurring checks in AGENTS.md → Maintenance, not dated.

- [maintenance.md](maintenance.md) — when each check last ran, what's waiting, history.
- [hotspots.md](hotspots.md) — where change concentrates, and when each spot is due a refactor.
- [security.md](security.md) — what protects the data, the dependency policy, the review checklist.
