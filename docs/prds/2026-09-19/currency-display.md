---
title: Currency display — anchors, denominations, and "what does 17 mean?"
created: 2026-09-19 09:20 CDT
source: verbal feedback while adding a variant; poe.ninja's currency page as the reference
status: implemented 2026-09-19 (see Implementation notes)
builds-on: docs/prds/2026-09-18/feedback-round-1.md (rates entered as money), docs/prds/2026-09-18/feedback-round-2.md §C
---

# Currency display — anchors, denominations, and "what does 17 mean?"

The app has one internal unit (divines) and shows most figures in it or in
exalts. That is right for arithmetic and wrong for reading. Two things
confused the user repeatedly:

1. **"Material prices: 1 div = 518 ex · 2.88 chaos · 1.63 regal · 17
   essence"** — the number next to each material is *units per divine*. The
   user does not think in units-per-divine for anything but exalts and
   chaos; a Perfect Essence of the Mind is "so many exalts each", never "so
   many per div".
2. **The rate editor pre-fills "1 ex = 0.001931 div"** — nobody edits the
   sixth decimal of a divine. The natural statement is "1 div = 518 ex".

The reference is poe.ninja's currency page: *base currency* on the left,
the arrow, "1 ×" the item on the right (e.g. "2.9 div ⇄ 1 Perfect Exalted
Orb"). This PRD adopts that reading direction and adds the anchors that make
any number legible in an economy where everything is relative.

## 1. Vocabulary

- **Anchors**: the three ratios the user reads constantly:
  `1 div = N ex`, `1 div = N chaos`, `1 chaos = N ex`. Together they locate
  any price. (Today the strip shows the first two; the third is missing.)
- **Price**: what one unit of a currency or material is worth, stated in an
  anchor currency: "Perfect Regal: 22 ex". Always *per one unit*, always in
  a denomination the user would pay with.
- **Amount**: a cost or revenue figure (item cost, batch profit). Also
  stated in a chosen denomination.

## 2. Denomination rule (one function, one home)

A single `denominationFor(divine, rates)` in `src/domain/money.ts` chooses
how to state any figure. Thresholds are *ratios of a divine*, so they hold
at league start (1 div = 80 ex) and mid-league (1 div = 500 ex):

| Figure | Show in |
|---|---|
| ≥ 1 div | divines, 1–2 decimals ("2.3 div"; whole numbers as "2 div") |
| ≥ ⅕ div and < 1 div | chaos, when a chaos rate is known; else exalts |
| < ⅕ div | exalts |
| 0 | "0" in exalts |

`formatDivine` gains this as the default path (today: ≥ 1 div → divines,
else exalts). The `smallUnit` option stays for callers that must force a
denomination (the sale-price input echoes what the user chose). The ⅕
threshold is a named constant so it can be tuned once; the user's own
numbers (~80 ex of a 400-ex div) are what it was set from.

Where a figure is shown in chaos or exalts, and the reader might not know
today's ratio, the anchors are visible on the same screen (§3). Never inline
"(≈ 0.3 div)" after every number — that is the noise this is removing.

## 3. Anchors: where and how

- **Header price strip** (every page): `1 div = 476 ex · 8.25 chaos`
  becomes three pills: `1 div = 476 ex`, `1 div = 8.25 c`, `1 c = 58 ex`.
  The third is derived (`ex per div ÷ chaos per div`); it is not a separate
  rate and has no override of its own. Clicking any pill opens the rate
  editor (§5). The league name and age stay.
- **Variant "Material prices" line**: stops repeating the anchors (they are
  in the page header already) and shows only the variant's materials, each
  as a *price* (§4).
- **Rate editor**: shows the anchors in the same orientation it lets the
  user edit them (§5).

## 4. Material and currency prices: "1 unit = price"

Every place a currency's rate is shown as a chip (`RateChip`,
`perDivText`) switches from units-per-divine to price-per-unit:

- `Perfect Regal Orb — 22 ex`, `Greater Essence of Opulence — 79 ex`,
  `Perfect Essence of the Mind — 2.1 c`, `Perfect Exalted Orb — 2.9 div`.
  The icon of the material sits on the left with "1 ×" implied (no "1.0"
  — the user asked that the trailing decimals go), the price on the right
  in the denomination §2 picks, with the anchor currency's icon.
- Exalts and chaos themselves are the exception: they are stated as anchors
  (`1 div = N`), because "1 ex = 0.002 div" is the very thing being
  retired. The strip handles them; material chips never include them.
- Hover title on a chip: the other two readings (`per div`, and in the
  other anchor currency) plus source and override state. That is the
  "full depth on request" home for ratios.

The variant cost breakdown (qty × each = total) already shows money via
`<MoneyText>`; it inherits §2 automatically and needs no change beyond
verifying that a 3 × 79 ex line reads as "237 ex" rather than "0.5 div".

## 5. Rate editor: edit in the direction you read

Today: `1 ex = [0.001931 div]`. After: each editable row is written the way
the user says it:

- Anchors: `1 div = [476] ex`, `1 div = [8.25] chaos`. Typing 480 means 480
  exalts per divine. (`1 c = N ex` is derived and read-only in the editor.)
- Materials: `1 Perfect Regal = [22] [ex ▾]` — amount plus a denomination
  picker limited to div / ex / c, pre-filled in the denomination §2 chose
  for its current price. Round 1's rule stands: nothing is inferred from
  magnitude; the picker is explicit.
- Pre-fills are rounded for display; only touched rows commit (existing
  behaviour). Conversion to divines goes through `resolveRateEntries` as
  today, with the anchor rows mapped to `1/N`.

## 6. What does not change

- Internal unit stays divines; `FrozenMoney.divine` is untouched.
- The two-snapshot rule and every frozen figure are unaffected: this is
  presentation and editing ergonomics only.
- `<MoneyText>` remains the only renderer; `currencyAbbrev` supplies "div",
  "ex", "c".
- The sale-price input: user types amount + picks currency, as now.

## 7. Tests

- `denominationFor` across the thresholds, including league-start rates
  (1 div = 80 ex → 12 ex shows as exalts; 30 ex shows as chaos if a chaos
  rate exists) and missing chaos rate (falls back to exalts).
- Anchor derivation: `1 c = N ex` from the two rates; absent when either is
  missing.
- Rate editor mapping: "1 div = 480 ex" commits `ex = 1/480`; "1 Regal = 22
  ex" commits `regal = 22/480`; untouched rows do not commit.
- Round-trip: a material priced at 2.1 c displays as 2.1 c again after a
  refresh with unchanged rates (no drift from rounding in the display path).

## 8. Open question

Whether the ⅕-div breakpoint into chaos is wanted at all, or whether
exalts-until-one-divine is simpler to read. The user leaned toward chaos in
the middle band but was unsure. Ship with the constant and the three-band
rule; flip the constant to 1 if the chaos band turns out to add reading
effort rather than remove it.

## Implementation notes (2026-09-19)

- `denominationFor` / `CHAOS_BAND_DIVINE` in `src/domain/money.ts`;
  `formatDivine` uses it by default, so every `<MoneyText>` inherits the
  three bands. A band whose currency has no rate falls through (chaos → ex
  → div); zero shows in exalts.
- `anchorsOf`, `unitsPerDivine`, `perDivineEntry`, `ANCHOR_CURRENCIES` live
  beside it. `1 c = N ex` is only ever derived.
- `src/features/prices/PriceStrip.tsx`: `AnchorPills` (header strip and the
  batch's craft-time panel), `PriceChip` (per-unit price via `<MoneyText>`,
  other readings in the hover title), `MaterialPrices` (chips without
  anchors, for the variant card and the profitability panel), and the
  rewritten `RateEditor`.
- Open question §8 stands: the band constant is `1/5`.
