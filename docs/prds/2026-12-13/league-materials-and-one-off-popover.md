---
title: League-only materials (Forgemarks & Bloodmarks), and the one-off popover
created: 2026-12-13 23:35 CST
source: one voice note, evening of day three of PoE2 1.0, with two screenshots
status: implemented 2026-12-13
builds-on: docs/prds/2026-12-13/money-as-paid-one-offs-and-price-toolbox.md
---

# League-only materials, and the one-off popover

## What was asked

1. **The one-off "+" popover is tiny.** It showed only the search field.
   The suggestions inside it scrolled, so nothing could be picked.
2. **Conquerors of Wraeclast's crafting materials.** The league added
   Forgemarks & Bloodmarks. Incurable Hide, for example, is a targeted annul
   for armour (minimum modifier level 35), and Undying Hide is the same at
   level 50. They should be addable like any material and priced from
   poe.ninja, where they are listed. They belong to this league and may
   never reach the base game, so they must not clutter later leagues.
   Preferred: hard-code them now, marked as league-specific; or get them
   from poe.ninja. Adding them by hand with manual prices is the last
   resort.

## What was built

1. The popover held the search field inside a `.popover`, which has a
   max height and `overflow: auto`. The search's own suggestion list was
   clipped inside it. The popover is now only the field, and the list hangs
   below it at full length.
2. `src/knowledge/league-materials.ts` holds league material families by
   hand. Each family has its league's base name, poe.ninja's overview type
   and its items, with names, trade tags and icons from the trade site's
   static data (group "Forgemarks").
   - **Which items:** 18 from the trade site. Your screenshot shows 17;
     the 18th is Bloodstone of Sevira, which poe.ninja doesn't price yet.
   - **In pickers:** the material search offers a family only while its
     league (or an HC/SSF variant of it) is selected. Each one is marked
     "league", and hovering the mark names the league.
   - **Prices:** poe.ninja's `Forgemarks` overview is fetched only for that
     league (`overviewTypes(league)`). Its values arrive in divines like
     every other overview.
   - **Old records:** anything already recorded with one of these items
     keeps its name, icon and trade tag in every league. Frozen costs never
     need a price again.
   - **When an item reaches the base game:** once the vendored EE2 data
     knows a name, the vendored entry wins. Delete its family here then.

## Choices

- **Hard-coded, not discovered from poe.ninja at runtime.** poe.ninja's
  type name changes every league, so a code change was needed anyway.
  Kept by hand, the list works offline and has proper icons. The trade
  site is the authoritative source for names and tags.
- **Scoped by league, not by a setting.** The league the user selected is
  already the context everywhere else (prices, links), so nothing new to
  manage.

## Also

- The sale currency picker's `searchable` mode, never switched on, is gone;
  `knowledge.currencyList()`, used only by a test, too.

## Deferred

- The full EE2 re-vendor for 1.0 (`npm run vendor:data`). It would bring
  1.0's stat and base changes too, which needs its own look at grading and
  parsing.
