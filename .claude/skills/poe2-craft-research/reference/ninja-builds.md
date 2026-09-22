# Reading build demand from poe.ninja (browser)

poe.ninja's builds API is internal and "not for third-party use" (poe.ninja/docs/api),
so this skill reads the **rendered page** in a real browser (Playwright MCP) the way a
person would: **one page load per slot, no parallel tabs, no direct API calls.**

## URL

The user usually supplies a pre-filtered URL. Its shape:

```
https://poe.ninja/poe2/builds/<league-url>?class=<Ascendancy>&skills=<Skill>&items=Rare+<Slot>
```

- `<league-url>` is lowercase with no spaces (e.g. `forbiddenrites`).
- `class` is the ascendancy name, `+` for spaces (`Gemling+Legionnaire`).
- `skills` is the skill the user names as primary. **Don't infer the primary skill from
  ninja's "Main Skills" list.** Its top entries are often support/buff skills (the user's
  Martial Artist shows Hollow Focus/Form at the top; the real attack is 10th). If the
  user didn't name one, ask.
- `items=Rare+<Slot>` limits results to characters wearing a rare in that slot, which is
  what makes the slot's mod panel about craftable items. If the page's filter uses
  different parameter names, copy what the UI puts in the address bar after clicking the
  filter once.

Slots (defaults): `Helmet`, `Body Armour`, `Gloves`, `Ring`, `Amulet`, `Jewel`.
Optional: `Boots`, `Belt`, `Quiver`. The user skips boots (too common) and belts (few
rares).

## Per slot

1. `browser_navigate` to the URL with `items=Rare+<Slot>`. Wait until the character count
   has rendered.
2. Record the **character count** for this filter and the unfiltered count (share of the
   build wearing a rare in this slot).
3. Find the **"<Slot> Mods"** panel (poe.ninja calls it e.g. "Ring Mods") and the
   **"<Slot> Base Types"** panel. `browser_snapshot` and read name + percentage.
4. The lists are **virtualised**: only visible rows are in the DOM. Scroll the panel
   (mouse wheel over it, or `browser_evaluate` scrolling its container) and snapshot again
   until the percentages drop **below 10%**. The lists are sorted by share.
5. Save to your notes: `slot, characters, [mod template, %], [base type, %]`.

## Reading the numbers

- Percentages are of characters matching the filter, so they are demand among buyers of
  that rare slot.
- **Implicits are mixed in.** Ring "Rarity" ≈ Gold Ring implicit, single resistances ≈
  Ruby/Sapphire/Topaz implicits, all-res ≈ Prismatic. Compare with the base-type panel
  and don't count an implicit as craftable demand.
- Mod text is a template ("# to maximum Mana") and matches `scripts/modpool.mjs` family
  names once any leading "+" is dropped.
- A mod at 70%+ is a must-have. Two or three such mods with a cheap targeted adder is
  the shape of the user's best craft.

## Gotchas (2026-09-22)

- Each panel shows the **top 12 rows only** (no virtualisation seen). Read them in one
  `browser_evaluate`: for each `h2` ending in "Mods" or "Base Types", take
  `h2.parentElement.parentElement.querySelectorAll('li')`.
- The **Weapon Mods panel mixes both weapon slots.** `Rare+Wand` and `Rare+Sceptre` (and even
  `&itembasetypes-Weapon=Shrine+Sceptre`) give nearly the same list. Use class-exclusive mods to
  attribute demand: sceptre-only "increased Spirit"; wand-only spell levels, cast speed, ele→cold.
- The unfiltered page's Items panel gives the rare share per slot ("Rare Ring 100%") in one load.

## Build guides

- **mobalytics:** hover tooltips are blocked by ad overlays. Item data sits in the page HTML
  as JSON (`"name":…,"itemClassSlug":…,"explicitDescriptions":[…]`). Regex it out of
  `document.documentElement.innerHTML` for every variant at once.
- **maxroll:** WebFetch works (server-rendered enough to summarise gear per slot).

## If the browser path fails

Tell the user. Don't switch to calling the API directly. They can paste the panel
contents, or a copied response from their own browser's DevTools.
