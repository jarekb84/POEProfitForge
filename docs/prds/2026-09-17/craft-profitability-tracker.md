---
title: Craft Profitability Tracker — Product Requirements
created: 2026-09-17 21:45 CDT
status: implemented (first pass, commits 1242fec…e454a5e on 2026-09-17)
supersedes: —
superseded-by: see docs/prds/2026-09-18/feedback-round-1.md for the first review round
---

# Craft Profitability Tracker — Product Requirements

> **How to read this:** Sections 1–3 are the whole idea. Section 4 gives you the
> vocabulary. Sections 5–8 are the behavioral requirements and get progressively
> more detailed. Sections 9–15 cover data, look and feel, scope, sequencing, and
> light technical direction. Appendix A describes the spreadsheet this replaces.
>
> If you only read one thing past section 3, read **Section 3 — Ethos**. It
> governs how every feature in this document should be built.

---

## 1. Summary

I craft items in Path of Exile 2 in batches and sell them. Today I track this by
hand in a spreadsheet, and the manual entry is slow enough that it discourages me
from tracking at all — which defeats the purpose.

This app replaces that spreadsheet. It has two jobs, and the second one matters
as much as the first:

1. **Capture** what a craft costs and what it earns, accurately, with prices
   snapshotted at the moments they actually matter.
2. **Make capture nearly frictionless**, because every action I record here is an
   action I already performed in the game. This app is duplicated effort by
   nature. The only way it earns its place is by making the duplicate cheap.

The payoff is being able to answer: *which crafts actually make money, which
variants of a craft make the most, and is the craft that printed divines on
Monday still worth doing on Thursday?*

---

## 2. The problems being solved

**Problem 1 — I don't know what's actually profitable.** I have a rough feel, but
my costs are approximations typed in by hand and my margins are guesses. My real
data shows batches ranging from +21 divine to −6 divine and I largely found that
out afterwards.

**Problem 2 — Crafts decay and I find out too late.** I spot a market
inefficiency, it works, and then other people find it too. The output that sold
for 10 divine on Monday sells for 1 divine by Thursday while the materials still
cost most of a divine. I want to notice that before I sink another batch into it.

**Problem 3 — Currency ratios move underneath me.** Costs are incurred at one
moment and revenue arrives at another, sometimes a week apart. My own records
show divine-to-exalt moving from 349 to 455 across a league while I applied a
single per-batch ratio to both cost and revenue. That is wrong, and correcting it
is central to this app.

**Problem 4 — Recording all this is tedious enough that I skip it.** Typing base
names, subtypes, batch numbers, and grading modifiers by hand takes longer than
the crafting does.

**Problem 5 — My research and my results live in different shapes.** I explore a
craft in one part of the spreadsheet with ad-hoc layouts that differ every time,
and record results in another. Nothing connects the modifier research to the
outcomes I actually got. Every new craft gets a new improvised structure.

---

## 3. Core ethos

These are not aspirations. Treat them as acceptance criteria that apply to every
feature in this document.

### 3.1 Friction is the product

Every interaction should be measured in clicks and keystrokes, and the count
should be aggressively low. Concretely:

- Recording a base I just bought should be: paste, type a price, done.
- Applying a variant's standard material set to a whole batch should be **one
  action**, not one per item.
- Adding an extra currency to a single item should be **one click on a visible
  affordance**, not a dropdown search through the game's entire currency list.
- Correcting a mistake should be as cheap as making the entry was.

If a flow requires opening a modal to fill in a value that could have been
inline, that flow is wrong. If a flow makes me search for something I use every
single time, that flow is wrong.

### 3.2 Simple surface, full depth on request

The model here is Factorio, not a mission control console. Factorio has enormous
depth but shows you two buildings on hour one and reveals the rest as you need
it. The failure mode to avoid is the idle-game UI: twenty panels, fifty greyed-out
skills, and every system in the game screaming at you on load.

So: the default view of anything is clean and shows what I need for the task in
front of me. The depth — per-item material breakdowns, price snapshots, cost
composition, variant comparisons — is always reachable, one deliberate
interaction away (expand, toggle, drill-in, hover), and never in my face by
default. Choose whichever disclosure mechanism reads cleanest for each surface;
the requirement is the principle, not the widget.

### 3.3 One behavior, one implementation

This codebase should stay extensible, because I will keep adding to it. The goal
isn't tidiness for its own sake — it's that **feature number forty should be as
easy to add as feature number four**, and that adding one thing shouldn't break
two others.

The specific failure to avoid: the same behavior implemented five different ways
in five places, each subtly different, so touching one breaks the rest.

**Before building any feature, run this check — explicitly, in writing:**

1. Does something in this codebase already do something similar?
2. If yes, is this genuinely different enough to justify a separate
   implementation, or is it the same behavior with different inputs?
3. If it's the same behavior, extend the existing one instead of forking it.
4. If this is the **third** time a similar thing is being built, stop and
   introduce the abstraction now, before adding the third copy.
5. If the honest answer is "this is different enough," say so and move on — don't
   abstract prematurely either.

This check exists because an agent's natural instinct is to execute the request
in front of it as directly as possible, which is locally correct and globally
corrosive. Step back and ask whether the change leaves the codebase easier or
harder to extend next time.

Also: modularize by feature/domain, co-locate logic, state, and UI for a concern,
and give shared concerns (price normalization, currency snapshotting, item text
parsing, modifier grading, money formatting) exactly one home each. Prefer boring,
obvious structure over clever structure.

I intend to stay relatively hands-off and let the agent make implementation
calls. This section is the guardrail on that freedom.

### 3.4 It should feel like a Path of Exile tool

This is a tool for a game, not a B2B SaaS dashboard. Someone opening it should be
able to tell at a glance what it's for. See Section 10 for specifics.

---

## 4. Vocabulary

Plain-language definitions so the rest of the document is unambiguous. Model
these however makes sense.

- **Craft** — a crafting idea. "Cold damage rings for build X." Owns reference
  links (market research, trade searches, build references), the desired-modifier
  research, and the grading rules for judging its outputs.
- **Variant** — a specific way of executing that craft. Same goal, different
  method or material set. A craft has one or more; they must be comparable
  against each other on profit.
- **Material plan** — what a variant normally consumes per item (e.g. a perfect
  regal plus three greater exalts), plus a short list of *situational* materials
  I sometimes use on good outcomes (e.g. an expensive desecration re-roll omen).
  The situational list exists so those materials are one click away later instead
  of buried in a search.
- **Batch** — one run of a variant. Has an acquisition stage and a crafting stage
  (see 6.4 / 6.5).
- **Item** — one physical item flowing through a batch. Carries **two captured
  states**: the base as purchased, and the result as crafted. Both matter.
- **Material application** — a record that a specific quantity of a specific
  currency was applied to a specific item, at a specific captured price.
- **Price snapshot** — the currency-to-divine ratios as of a moment, frozen.
  There is a craft-time snapshot and a sale-time snapshot, and they are not the
  same number.
- **Outcome tier** — a named quality bracket for a craft's output ("2 prefixes +
  2 suffixes + rarity"), each with its own saved trade search and last-observed
  market price. This is how I estimate what a result is worth before selling it,
  and how I detect that a craft has been saturated.
- **Grade** — the score an item's result gets from the craft's grading rules.
- **Sale** — the item sold, for an amount, in a currency, at a moment.

---

## 5. The main views

Three surfaces in v1. Each is described further in Section 6.

### 5.1 Crafting workspace
Where crafts, variants, and batches live. Define a craft and its desired
modifiers, define its variants and material plans, start a batch, add bases as I
buy them, then run the crafting stage. This is where I spend most of my time and
where the friction requirements bite hardest.

### 5.2 Inventory & sales
A cross-batch list of everything crafted but not yet sold. I find an item fast,
enter what it sold for, and move on. This is a high-volume, low-ceremony surface:
it should feel like ticking boxes.

### 5.3 Summary & analytics
Where I find out whether any of this works. Profit by batch, by craft, by
variant, over time. Losses must be as visible as wins. Simple charts are welcome;
clarity beats density.

---

## 6. Behaviors in detail

### 6.1 Defining a craft

I create a craft, name it, and attach one or more reference links — the trade
searches, the build pages, the market research I used to justify it. Links should
be easy to add, label, and open later, because re-checking them is how I decide
whether a craft is still alive.

A craft also holds my **modifier research**: the list of modifiers that make its
output valuable. For each one I want to record:

- Whether it's a **prefix or a suffix**. This matters constantly — outcome
  quality is usually expressed as a prefix/suffix combination, and prefix and
  suffix slots are contested separately during crafting.
- Optionally, **how common it is on the builds I researched** (a percentage I
  pull from build data). It's the justification for calling a modifier desirable,
  and I want it visible when I revisit the craft months later.
- Its relative importance, for grading (6.3).

Today this research lives in an ad-hoc corner of a spreadsheet, structured
differently every single time. Giving it one consistent home is a real part of
this app's value.

### 6.2 Defining a variant

A variant needs a name, optionally its own reference links (the trade search for
*this* execution's output often differs from the craft's general research), and
its material plan.

Defining the material plan is itself subject to the friction rules: picking the
three currencies I use should be quick, and once chosen, **those three are what I
see** when I'm working a batch — not a full currency catalogue. The situational
materials I designate get a secondary, still-one-click place in the UI.

The variant should show me its **projected per-item cost** and, on request,
**what fraction of that cost each material represents**. This is genuinely
decision-driving: in one of my real crafts a single material is 63% of the total
cost, which immediately tells me where to look for savings or which variant to
try. Projected cost updates with current prices; it isn't frozen.

I should be able to add a new variant of an existing craft cheaply, ideally by
duplicating an existing one and adjusting it, since variants are usually small
deltas on each other.

### 6.3 Modifier grading

Today I eyeball crafted results and assign fuzzy scores by hand across a set of
cumulative quality buckets, plus a count of how many modifiers landed at each
tier. It works, roughly, but it's inconsistent between sessions and it's slow.
Replace it with rules — but keep the shape, because the shape is right:

- **A small number of cumulative quality thresholds.** An item that clears the
  top bar also clears the lower ones. Fractional credit is meaningful: a
  desirable-but-off-build modifier counts for part of one.
- **A tier distribution.** How many of the item's desirable modifiers landed at
  T1, T2, T3, and so on. This is what tells me whether a result is sellable at a
  premium or just sellable.

When defining a craft, I declare which modifiers matter and how much, using the
research from 6.1. Entering modifiers should tolerate my approximate memory of
their names — autocomplete against real modifier data, don't make me type exact
strings.

Then, when I paste a crafted result, the app grades it automatically. The scoring
scheme is yours to design; the requirements are that it be **rule-driven,
consistent across items, explainable (I can see *why* something scored what it
did), and adjustable after the fact** without invalidating past batches.

An item's grade should later be comparable against what it actually sold for.
That's the feedback loop that tells me whether my sense of "good modifier" is
correct.

### 6.4 Batch — acquisition stage

I start a batch against a variant. Then, over minutes or days, I accumulate
bases. I might buy them opportunistically as good prices appear, so this stage
stays open as long as I want it to.

For each base: I copy the item in-game and paste it in, the app recognizes and
retains it, and I enter what I paid. Price entry must be fast — inline, keyboard
friendly, no modal.

The base is captured **as a base**, separately from what it later becomes,
because a magic item with two modifiers becomes a differently-named rare after
crafting and I lose the purchase context otherwise.

**Capture everything the pasted text contains about that base**, not a summary of
it:

- Base type and its **implicit modifier including the actual roll** — not just
  "Topaz Ring gives lightning resistance," but whether this one rolled 5% or 15%.
- **Item level.**
- **The modifiers it already had when I bought it, with their tiers and
  prefix/suffix designation.** I buy bases by searching for one of three
  acceptable prefixes and one of five acceptable suffixes, so which ones this
  particular item had is exactly the thing I'll want to correlate against
  outcomes later.
- Whatever else the paste offers. Store it.

The "subtype" column in my current spreadsheet is shorthand I invented because
typing the real detail by hand was impossible. It is not the requirement — it's
the compromise the requirement is replacing.

None of this needs to be surfaced in the UI on day one. **Capture it now so it's
there when I want to ask the question**: which bases were actually worth buying,
and did a better implicit roll or a better starting modifier produce a better
result?

The acquisition stage should show a running count and running base spend without
me asking, but should not clutter the view with the full cost breakdown — that's
depth, available on request.

### 6.5 Batch — crafting stage

Deliberately a **separate stage** from acquisition, because it happens at a
different time and at different prices.

What I need:

- **Bulk-apply the variant's standard material plan to every item in one
  action.** This is the single most important interaction in the app.
- **See, per item, what has been applied**, compactly — small icons or similar,
  scannable at a glance across a dozen rows. Not a wall of text.
- **Add a material to one specific item in one click**, drawn from the variant's
  standard and situational lists. This happens when an item rolls well and
  deserves an expensive follow-up — I'll do that on two of twelve items, and it
  needs to be trivial.
- **Remove a mistaken application cheaply**, ideally on hover, without that
  control cluttering the resting state of the row.
- **Capture the crafted result** by pasting the item again, which triggers
  modifier grading (6.3).
- **See a running cost tally** for the batch as I go, without it dominating the
  screen.

Multiple passes are normal. I might apply a base set to all twelve, then a second
material to three, then a third to one. The UI should make repeated partial
passes feel natural rather than fighting a linear wizard.

Base cost and crafting cost stay separately visible per item, because the ratio
between them is something I actively reason about.

### 6.6 Price snapshots and normalization

This is the accounting heart of the app. Get it right.

**Two independent snapshots.** Costs are captured at craft time. Revenue is
captured at sale time. They are frozen separately and neither is ever
retroactively recalculated. A batch crafted Monday and sold Thursday uses
Monday's ratios for cost and Thursday's ratios for revenue, and the profit is the
difference between those two frozen figures.

My current spreadsheet applies a single per-batch ratio to both sides. That was
never the intent — it's what I settled for, because looking up and typing the
currency ratios again at every individual sale was more manual work than I was
willing to do. The app removes that constraint by pre-filling the sale-time
snapshot automatically, which is precisely why this is a **v1 requirement and not
a refinement**. It's the main piece of accounting I know is wrong today and
couldn't fix by hand.

**Defaults from market data, editable by me.** When I snapshot, the app pre-fills
current market prices from an external price source. I can then adjust any of
them before committing. This is not a nicety — the in-game currency exchange lets
me place orders away from market, and the public price source lags, so the
pre-filled number is a starting point, not gospel.

**Value materials at opportunity cost, not at what I paid.** If I bought a
currency for 4 exalts two days ago and it's worth 10 today, my craft costs 10,
because using it means giving up selling it for 10. The app records
replacement/market value at time of use. (Tracking what I actually *paid* to
acquire materials is explicitly deferred — see Section 11 — but design so adding
it later doesn't require re-architecting the cost model.)

**Normalize to divine, but display sanely.** Divine is my mental unit and the
comparison currency across the whole app. But don't show me `0.01 div` — show the
equivalent in a smaller denomination when the value is small. One formatting
authority, used everywhere. Whatever ratios produced a given figure should be
inspectable on demand (depth, not default).

### 6.7 Outcome tiers and expected value

For a given craft I want to define a handful of **outcome tiers** — the quality
brackets its results actually fall into, described the way I think about them
("2 prefixes, 2 suffixes, plus rarity"). Each tier holds:

- A saved **trade search link** that finds comparable items on the market.
- The **last observed price** for that tier, with the date I observed it.

This is how I know what a crafted item is roughly worth before I list it, and —
more importantly — it's the mechanism behind the saturation check in 6.9. A tier
whose observed price has fallen from 5 divine to 1 divine is the signal I'm
looking for.

Re-checking a tier should be one click to open the search and one field to record
what I saw. Do not try to scrape or automate the price; just make recording it
trivial and make staleness visible (a price observed eight days ago should look
different from one observed today).

Ideally, a graded result (6.3) suggests which outcome tier it landed in.

### 6.8 Selling

From the inventory view (5.2), I find an unsold item and record the sale: an
amount and a currency. **Sales happen in different currencies** — divine, exalt,
and chaos are all normal — so currency selection must be part of the entry, not
an assumption.

At that moment the app takes a **sale-time price snapshot**, showing me what
chaos, exalts, and divine are worth right now, pre-filled and adjustable, and
freezes it against that sale.

Recording a sale should take seconds. This is the highest-frequency interaction
in the app after item capture.

### 6.9 The "is this still profitable?" check

A first-class, fast answer to the recurring question: *given current prices, does
this craft still make money?*

For a given craft or variant: show me what its material plan plus a base costs
**right now**, next to its outcome tiers and their last observed prices, and let
me judge the spread. My bar isn't "above break-even" — it's a multiple of cost,
so show margin as a **ratio**, not just a difference.

Both sides of that comparison can rot independently: material costs rise, or
output prices collapse. Both should be visible, with their observation dates.

This is the market-saturation early warning system. It should be reachable in one
or two clicks from anywhere I'm looking at a craft, and usable mid-league on a
craft I haven't run in days.

### 6.10 Finding items

I need to locate an item fast, across all batches, by more than one route:

- **Fuzzy text search** on names and modifiers, for when I roughly remember it.
- **Paste the item text** — I can copy a sold item out of the game's sales
  history, so pasting the full export should match it to the tracked item
  directly. This should be the fast path.

Filtering the inventory list (by craft, variant, batch, age, grade) should also
be available without ceremony.

### 6.11 Item text capture

Pasting game item text is the primary input method for the whole app, so it must
be forgiving and fast. It should extract what it can — name, base type, item
level, implicit and its roll, rarity, and every modifier with its tier and
prefix/suffix designation — and **always retain the raw pasted text** so nothing
is lost to a parsing gap. If parsing partly fails, accept the item anyway and let
me fill the gap; never reject a paste and make me retype.

**Capture maximally, display minimally.** Extract and store everything the paste
offers, for both the purchased base and the crafted result, even where no screen
shows it yet. Storage is cheap; re-collecting data I threw away is impossible.
This is the data-layer counterpart to the progressive disclosure rule in 3.2 —
the UI stays sparse, the record stays complete.

Pasting should be possible without clicking into a specific field first wherever
that's sensible. See Section 9.2 for where the modifier knowledge comes from.

### 6.12 Summary & analytics

Profit reporting, all normalized to divine:

- Revenue, cost, and profit per batch, with **losses clearly marked** — roughly a
  quarter of my real batches lost money and I want that impossible to miss.
- The same, grouped by craft, by variant, and over time — so I can see that
  variant B beats variant A, or that this week beat last week.
- Drill into a batch and see its items: base cost, crafting cost, grade, sale
  price and currency, and how long it took to sell.

Later-stage analytics I want eventually but don't need on day one: sell-through
rate per batch, actual sale price versus the outcome tier's expected price, cost
composition (bases vs. materials), and spread distribution.

---

## 7. Interaction requirements (the friction budget)

Restating as testable rules, because these are the things most likely to get
quietly dropped during implementation:

1. Recording a purchased base: paste + price + confirm. Nothing else.
2. Applying a variant's standard materials to an entire batch: one action.
3. Applying any material from a variant's standard or situational list to one
   item: one click, from a control already visible on that row.
4. Recording a sale: find the item, type the amount, pick the currency, confirm.
   Snapshot happens automatically with editable pre-filled values.
5. No dropdown that requires searching a large catalogue for something I use
   every single time. Frequently-used things are pre-scoped by the variant.
6. Every resting view is uncluttered. Cost breakdowns, price snapshots, and
   material detail are one deliberate interaction away, never present by default.
7. Undo/remove is always as cheap as the action it reverses.
8. Keyboard-first wherever repetition happens: paste, tab, type, enter, next.

---

## 8. Persistence

**Non-negotiable from day one: this data survives a page refresh.** Nothing
lives only in memory. Losing a league's worth of records is a total failure of
the product.

- Use **IndexedDB**. I've used cookie/localStorage-shaped persistence before and
  it gets wonky. The data volume here is modest, but structured records with
  relationships and growing history belong in a real client-side store.
- Writes should be durable as I go, not on some explicit "save" action. I should
  never think about saving.
- **Export and import** the full dataset as a file. I want to be able to back it
  up, move it between machines, and recover from a browser clearing site data.
  Backup file export can be simple; it just has to exist and round-trip.
- Schema will change as the app grows. Plan for versioned migrations from the
  start rather than retrofitting them after the first breaking change.

---

## 9. Item and modifier knowledge

Path of Exile 2 has thousands of modifiers and base types. **Do not hand-write
this data, and do not have an AI generate it** — it will be wrong, and it goes
stale every patch. Research has already been done; here's what exists and how to
use it.

### 9.1 Tiers come from the game, not from a database

When "Advanced Mods" is enabled in the game's UI options, the copied item text
already includes, per modifier, its **tier** and whether it's a **prefix or
suffix**. That is the bulk of what grading needs.

So: **parse what the game gives you.** No modifier database is required to grade
a pasted result. This removes the hardest part of the problem. (The app should
tell me if I've pasted non-advanced item text that lacks tier information, rather
than silently grading it wrong.)

### 9.2 Modifier and base data for autocomplete and trade links

For the things paste *can't* give you — autocompleting modifier names when I
define desired modifiers, listing base types, and constructing trade search
URLs — use existing community data rather than building your own:

- **Exiled Exchange 2** (`github.com/Kvan7/Exiled-Exchange-2`) — MIT licensed,
  TypeScript, actively maintained (updated within hours of patches), ~1.2k stars.
  It is the PoE2 successor to Awakened PoE Trade and does exactly this job for a
  living. (Take its **data**, not its interface — see Section 10, where Awakened
  PoE Trade's look is the explicit anti-reference.) In
  `renderer/public/data/en/` it ships two plain NDJSON files:
  - `stats.ndjson` — ~2,500 modifiers with canonical text, matcher patterns,
    internal ids, and **official trade stat IDs**.
  - `items.ndjson` — ~4,000 item bases with names, categories, and icons.

  Roughly 2.5 MB combined, which is entirely reasonable to vendor into a static
  app. The trade stat IDs are a bonus: they let the app **generate trade search
  links from selected modifiers**, which directly serves the outcome-tier
  workflow in 6.7 instead of me hand-building searches.

  Vendor these files with attribution and preserve the MIT notice. Pin a known
  version and re-pull deliberately; don't fetch from a third-party repo at
  runtime.

- **`@poe2-toolkit/mod-extractor`** (MIT, npm) — extracts affix ranges, tiers,
  and spawn tags directly from the game's own data files. This is the answer *if*
  I later want roll quality *within* a tier (my "is this a low roll of T1 or a
  high roll of T2" question). It's a build-time extraction tool, not a browser
  library. **Defer this.** Tier alone is enough for v1.

- **Official trade API** — the game's own trade data endpoints exist but are
  bot-blocked (verified: they return HTTP 403 to non-browser requests). If the
  app ever calls them, it goes through the Cloudflare Worker proxy with
  appropriate headers. Treat as a later enhancement, not a v1 dependency.

### 9.3 Design rule

Keep item/modifier knowledge behind **one seam**. The app asks "what modifiers
exist," "what bases exist," "what's the trade ID for this modifier" through a
single interface, and where those answers come from is an implementation detail
that can change. This is the same one-behavior-one-implementation rule from 3.3,
applied to the riskiest external dependency in the project.

---

## 10. Look and feel

This should read as a **Path of Exile tool**, not a business dashboard. This
section is more prescriptive than the rest of the document because the reference
point is specific and I care about it.

**The reference: PoE Overlay II.** Lean toward that look — ornate, warm, clearly
part of the game's world, while still being a legible data tool.

**The anti-reference: Awakened PoE Trade.** Functional, but it reads as a
generic app bolted onto a fantasy game. Do not land there.

Concrete vocabulary to work from:

- **Backgrounds are near-black with a warm brown undertone**, not neutral grey
  and not flat black. Panels are layered: rounded dark inset panels sitting
  inside a framed outer container, creating depth.
- **Ornate gold framing on major panels** — a fine double-line border with
  decorative corner flourishes. Used on containers, not on every element.
- **Headings in gold, small-caps, serif**, sometimes centered and flanked by
  symmetrical ornamental flourishes. Supporting labels in muted warm grey.
- **The game's own color language, reused rather than reinvented:** item rarity
  colors for rarity, the game's blue for modifier text, gold for emphasis.
- **Numbers carry semantic color** — green for gains, red for losses — and are
  allowed to be large and confident in summary tiles.
- **Currency is always shown as its orb icon**, inline with the number, including
  inside dropdowns and selectors. Never a text abbreviation where an icon fits.
- **Compact pill badges for labeled values** (`2.0 ✦ Profit`, `2.5 ✦ Loss`) in
  list rows, color-coded.
- **Row-based lists with a per-row expand chevron** and small icon actions on the
  right — which is a good native fit for the progressive disclosure in 3.2.
- **A left vertical icon rail** for top-level navigation rather than a horizontal
  nav bar.

Note that PoE Overlay II's trade-tracker layout — big color-coded stat tiles
above a scannable history list of expandable rows with profit/loss pills — maps
almost directly onto the summary view in 5.3. Use it.

It does **not** need to be pixel-faithful to the game's own windows. But someone
glancing at it should think "that's a PoE tool," and the theme should feel native
rather than applied.

Don't let theming fight legibility. Dense numeric tables are the core of this app
and they must stay scannable — the ornamentation belongs on containers and
headings, not in the way of the data.

---

## 11. Explicitly out of scope for v1

- **Any form of automated capture from the game** — screen recording, OCR, log
  parsing, memory reading. Crafting is non-linear and interruptible; inferring it
  from a video is a different product. Copy/paste is the accepted interface.
- **Tracking acquisition cost of crafting materials** (what I paid vs. what
  they're worth). Interesting later; costs are valued at opportunity cost for now
  (6.6). Don't paint the cost model into a corner that prevents adding it.
- **Price history / time-series of the market.** Snapshots at the two moments
  that matter, plus manually-observed outcome tier prices. Not a market database.
- **Roll quality within a tier.** Tier is enough for v1 (9.2).
- **Build-level modifier understanding.** This is not Path of Building. It does
  not need to know that two modifiers interact.
- **Multi-user anything.** Single user, my data.
- **Automated trade integration.** Generating search links is in scope; listing,
  buying, and live inventory sync are not.

---

## 12. Suggested build order

Ship a thin vertical slice first, then deepen. Each step should be usable.

1. **Craft → variant → batch skeleton**, with item capture by paste and base
   price entry, persisted in IndexedDB. (Acquisition stage working end to end.)
2. **Crafting stage**: material plan on the variant, bulk apply, per-item apply
   and remove, craft-time price snapshot, running cost.
3. **Inventory & sales**: unsold list, search by text and by paste, sale entry
   with currency and sale-time snapshot.
4. **Summary**: per-batch and per-craft profit in normalized divine, losses
   visible.
5. **Modifier research + grading rules** and automatic result scoring.
6. **Outcome tiers** with trade links and observed prices.
7. **"Still profitable?" check** combining current material cost against outcome
   tier prices.
8. Deeper analytics, variant comparison, charts.

Persistence and export matter from step 1.

---

## 13. Technical direction (deliberately light)

Decide the details yourself; these are the fixed points.

**Stack**

- **React**, single-page app. **Not Next.js.**
- **Vite 8** (Rolldown-powered; Rolldown is the default bundler as of Vite 8, no
  opt-in needed). Builds and HMR should be fast and stay fast.
- **TypeScript 7** (the Go-native compiler, GA July 2026). Static safety is a
  requirement, not a preference. Note: TS 7.0 has no stable programmatic API
  until 7.1, so `typescript-eslint` cannot run on it — plan lint accordingly.
- **Biome** for formatting and linting (it has its own parser and doesn't depend
  on the TS compiler API, which is why it works here). Lint enforced, not
  decorative.
- **Vitest** for unit tests. See Section 14 for testing philosophy.
- **IndexedDB** for persistence (Section 8).

**Deployment and data**

- Ships as a **static app**.
- A **Cloudflare Worker acts as a proxy** for third-party resources that would
  otherwise be blocked — market price data in particular, and any game trade
  endpoints later (these actively reject non-browser requests). Keep the proxy
  thin, and keep the app's dependence on any one external price source behind a
  single seam so swapping or adding sources later is a contained change.
- Bundled game data (9.2) is vendored at a pinned version, not fetched at runtime
  from someone else's repository.

**Code expectations**

See Section 3.3, including the pre-flight check before every feature.

---

## 14. Testing philosophy

Agents tend to generate a large volume of low-value tests. Don't.

- **Test behavior, not permutations.** A handful of meaningful tests beats
  hundreds of edge-case variations that mostly assert the implementation back to
  itself.
- **Prioritize the things that would silently corrupt my data or lie to me:**
  price normalization and divine conversion, the two-snapshot cost/revenue math,
  profit calculation, item text parsing, modifier grading.
- **Prefer higher-level tests** that exercise a real behavior end to end over
  unit tests pinned to internal structure — the latter break during exactly the
  refactors that Section 3.3 wants to stay cheap.
- **UI chrome does not need exhaustive coverage.** Logic does.
- If a test wouldn't catch a bug I'd actually care about, don't write it.
- End-to-end tests gating commits may come later. Structure things so that's
  possible, but don't build it now.

---

## 15. Repo guidance for future sessions

Create an **`AGENTS.md`** (and/or `CLAUDE.md`) in the repo that carries the
principles in this document forward, so every future session inherits them rather
than just the feature list.

Requirements for that file:

- **Short.** Not a wall of text and not a restatement of this PRD. Scannable
  principles with enough specificity to act on.
- It must cover, at minimum:
  - The friction ethos (3.1) and the friction budget (Section 7).
  - Progressive disclosure (3.2).
  - The **pre-flight check before adding a feature** (3.3) — written as a
    procedure to follow, not a value to admire.
  - The testing philosophy (Section 14).
  - **Capture maximally, display minimally** (6.11) — store everything a paste
    gives, surface only what a screen needs.
  - Where the single seams are: price/currency normalization, item parsing,
    modifier data, persistence.
  - The visual theme (Section 10), including the PoE Overlay II reference and
    the Awakened PoE Trade anti-reference.
- Keep it current. When an architectural decision is made that future features
  should follow, it belongs there.

---

## 16. Definition of done, for any feature

A feature in this app isn't finished when it works. It's finished when:

1. It works, and the numbers it produces are correct under the two-snapshot
   model.
2. The interaction cost is at or below the friction budget in Section 7.
3. Its resting state is clean, and its depth is reachable without clutter.
4. It reuses the existing shared behaviors rather than reimplementing them, and
   the pre-flight check in 3.3 was actually run.
5. The math and parsing it relies on are covered by meaningful tests.
6. Its data persists across a refresh.

---

## Appendix A — What the current spreadsheet does

Context for what I actually track today, and why the model above looks the way it
does. This is the thing being replaced, warts included.

**The results sheet** is one row per crafted item, with columns for: sale price
recorded separately in divine, chaos, and exalt; batch number; base cost; craft
cost; total cost; craft name; item type (ring, amulet, jewel, gloves); item name;
a shorthand subtype combining base and implicit ("Topaz - Light Res", "Solar - +
Spirit", "Bound - AR/ES"); three cumulative quality scores; and counts of
modifiers at tiers T1 through T6. Roughly 10–12 items per batch, batches numbered
sequentially through the league.

That subtype shorthand exists only because typing the real base detail by hand
wasn't viable. It is not a model to reproduce — see 6.4 for what should actually
be captured.

**The exploration area** is where I research a craft before running it, and it's
improvised differently every time. Typically: the craft name and a headline
percentage, a trade search link with a result count, a list of desirable
modifiers each with a build-popularity percentage and a prefix/suffix marker, and
a material list with per-material cost in exalts plus each material's share of
total cost. Sometimes there's a second block underneath for an alternative
variant, and sometimes a small table of outcome tiers — modifier combinations
with their own trade links and observed prices.

**The summary** is a pivot over batches: revenue summed per currency, total cost,
the divine-to-exalt and divine-to-chaos ratios for that batch, cost in divine,
revenue, and profit. Ratios were recorded once per batch and applied to both cost
and revenue — not by choice, but because re-checking and typing ratios at every
individual sale was too much manual work to sustain. That is the accounting flaw
Section 6.6 fixes, and the reason it's a v1 requirement. Across one league the
divine-to-exalt ratio moved from 349 to 455.

**What the numbers showed:** about a quarter of batches lost money, results
ranged from +21 to −6 divine, and the biggest wins were large enough that the
losses were worth tolerating — which is exactly why accurate tracking matters
more than intuition here.
