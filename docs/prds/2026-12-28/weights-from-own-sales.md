---
title: Weights from your own sales, and what a price was compared with
created: 2026-12-28 18:40 CST
status: implemented (1.22.0)
source: a voice note with two screenshots; the 2026-12-29 00:11 backup (129 ring sales this league, 77 captured pages)
builds-on: docs/prds/2026-12-28/evidence-like-with-like.md, docs/prds/2026-12-23/pairs-price-pairs.md
---

# Weights from your own sales, and what a price was compared with

Two wishes: the app itself, not a review by an AI, should say which weights to change; and a price should remember which market it was set against.

## What was asked, what was built

| Asked | Answer or change |
|---|---|
| What does the number under Asks mean? Should I click the coloured ones? | Items with it ask that many times what their score says. No: see below. The column is "Listings", nothing in it is clickable, and weights worth trying have a column of their own ("Try") |
| Put the review's insight into code | `worth/fit.ts`: all weights fitted to own sales at once, offered in one click only when it holds on sales it hadn't seen |
| Is the data too small? | Rings: 99 sales with both manas, enough for modifiers on six or more. Gloves: 13, not enough (40 needed) |
| Separate paste buttons; do pages overwrite each other? | A line and a button for each site. Pages add up; the same page again replaces its older copy |
| Which ring types to buy, by meetthemarket.gg | Not answerable from it: see below |
| Record how many listings matched, and the search as it ran | Both were captured and never shown. Now "Compared with", with a way back to that very search |
| Too loose, too tight | A verdict beside the count, from what rings sold for |
| Filters changed on the site | What the page's search asked for becomes the item's must-haves: added, loosened or taken out |
| Total elemental resistance instead of lightning | Offered from 20% in all, in place of the single elements |
| Clearer pricing section | One label per line: must also have, compared with, rivals |

## The Listings column misleads

A page holds the cheapest of what a search found, so what is common on cheap items looks overweighed. Taking its hint for elemental resistance (1.5 to 0.73)
would have lowered the rank correlation of score and price on own sales from 0.77 to 0.70 (last league 0.83 to 0.73). Of the five "lower it" hints that
own sales could check, four ordered them worse. So a hint from listings is tried on own sales first, and a lower weight needs at least six of them to back it.

## The fit

Ridge regression of log price on the modifiers, within this league, pulled toward today's weights as if by 40 sales. A pair's halves are never
lowered: every sale it learns from has both. Offered when batches left out are ordered better by a point or more, and another league's not worse.

How often the score picks the dearer of two sales from one batch:

| Starting from | Now | Fitted, on batches it hadn't seen | Offered |
|---|---|---|---|
| The bare trade link | 72% | 79% | Yes: % mana 21, chaos 3.4, regeneration 0.72, implicit cast speed 0, strength 0.16, dexterity 0.37 |
| The weights before 2026-12-28 | 76% | 80% | Yes, much the same |
| Today's | 80% | 81% | No: last league's sales would be ordered worse |

The first row is about what two reviews by hand arrived at. Fitted before batch 16 and tried on it: 82% to 89%. It isn't always right: before batch 14 (15 rings), from
the older weights, 79% would have become 75%.

## How many matches make a market

27 rings of batch 16 were priced off a page. Under 50 matches, asked near the suggestion: five sold for 0.54 to 0.91 of it, two not at all. 50 to 860: about right.
About 2,000: three sold for 2.1 to 3.8 times it. Hence narrow under 50, loose over 1,000 (`pricing/marketSize.ts`). Few rings, and the must-haves differ too.

Six different searches on 2026-12-24 were recorded as exactly 50 matches. The page most likely said there were more in words the script didn't know. Script 1.2.0 passes the
words on, and a full page's worth without a total counts as "or more", never as all there is.

## meetthemarket.gg can't rank the bases

Its share of dear items: Amethyst 53%, Ruby 40%, Prismatic 37%, Sapphire 27%, Topaz 10%, Lazuli 4%. Own sales this league, mean divines: Topaz 6.6, Prismatic 5.0,
Ruby 3.4, Amethyst 3.4, Sapphire 2.5, Lazuli 1.3. The line between dear and ordinary seems to sit elsewhere on each page, so only modifiers within a page compare.

## Not built, and why

- **Groups of interchangeable modifiers** ("any two of these flat damages"). The weighted sum already is that. What stands in for what changes with each patch, and
  13 glove sales can't teach it. Elements are the one group that holds for everyone.
- **Must-haves picked by the app.** 27 priced rings show how many matches are too few, not which modifier to drop.
