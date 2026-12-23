---
title: What makes an item worth 100 divines — pricing expensive crafts, and where AI can help
created: 2026-12-22
status: idea — not scheduled
updated: 2026-12-22 — rebuilt on the finished gloves batch; price suggestions added
source: three voice notes on the 1.0 projectile-gloves craft, nine screenshots, the 2026-12-17 and 2026-12-22 backups
builds-on: docs/ideas/automatic-modifier-desirability.md, docs/ideas/craft-odds-and-expected-value.md, .claude/skills/poe2-craft-research
---

# What makes an item worth 100 divines

> The model has moved on: read [Pricing, v2](pricing-v2.md) first. The evidence, options and sources below still stand.

## The short version

**Your research before crafting was right. The prices you typed afterwards came from a
different kind of item.**

- Before the batch, your saved searches said a +2 pair with two good modifiers sells for
  about **18 div**, and a +1 pair for about **5**.
- Your six +2 pairs sold for 15–50 div, **median 21**. Your three +1 pairs sold for 3–10.
- You asked **425 div** for those nine pairs and got **190**. The asks came from later
  searches like the one in your screenshot, which wants three premium prefixes. *None of your
  eleven finished pairs passes it.*

**Where the money went:** the batch cost 247 div and has earned 190. One pair took
**70 div** of that, mostly in Incurable Hide cycles, and never hit. Without it, the batch is about
14 div ahead, with two pairs still to sell.

**The craft itself is thin.** Your plan and chaos spam both needed about 30 div per +2, and a
typical +2 sells for about 21, with +1 pairs making up some of the gap. It pays well only when the *other* modifiers are right, and your two best
sales suggest which: projectile damage, projectile speed and Surpassing chance, not flat
damage.

**What I'd do, in order:**

1. **Price each pair from the saved search it actually passes.**
   [The pricing pass](#the-pricing-pass) needs no code.
2. **Have Profit Forge show that price while you type the ask.** The knowledge was already in
   the app; it just wasn't on screen when it mattered.
3. **Give each search its own hit chance.** One 25% figure made a +2 with four good
   modifiers look like 4× its cost.
4. **Set a stop point before any fishing loop** ([how](#when-to-stop-fishing)).
5. **Extend the research skill** to build buyer profiles from your screenshots.

Your weighted-sum idea is worked through in
[Could Profit Forge suggest the price?](#could-profit-forge-suggest-the-price)

**What I'd rule out:** any AI or script driving the trade site, on your account or a spare
one. GGG's terms forbid it in plain words ([details](#what-is-safe-for-your-account)).

---

## What happened with the gloves

From the 2026-12-22 export (batch 15, 36 pairs), your two test sheets, and your saved
searches, whose filters I decoded from their links on this machine.

### Forecast against ask against sale

"Your search" is the best saved search the finished pair passes, with its Dec 19 price.

| Pair | Other modifiers that stand out | Your search | Asked | Sold |
|---|---|---|---|---|
| **+2** | Projectile damage T2, **Surpassing T1**, crit chance | 18 | 100 | **50** |
| **+2** | **Projectile damage T1, projectile speed T1** | 18 | 80 | **40** |
| **+2** | Life T2, evasion T1, penetration. No good modifiers by your list. | under 18 | 25 | **22** |
| **+2** | Projectile damage T1, cold T2 | 18 | 70 | **20** |
| **+2** | Projectile damage T1, crit chance T4 | 18 | 45 | **20** |
| **+2** | Projectile speed T1, crit chance T3 | 18 | 50 | **15** |
| +1 | Projectile speed T1, cold T2 | 5 | 15 | 10 |
| +1 | Crit chance T2 | under 5 | 25 | 10 |
| +1 | Physical T3, fire resistance | 5 | 15 | 3 |
| +1 | Fire T2, physical T3, lightning T3, attack speed T3 | 5 | **150** | unsold |
| +1 | Nothing on your list | under 5 | 15 | unsold |

- **Your table predicted these sales far better than the later asks did.** It was even a
  little cautious.
- **The one +2 pair priced near your table sold in about a day**, at 22 of the 25 asked. The
  +2 pairs asked at 45–80 took between a day and a half and three days, and sold for half or less.
- **The 150-div pair is a +1.** Three flats look impressive, but the lightning
  roll misses both searches' minimums. Your table puts it near 5; since +1 with *three* good modifiers was 13, I'd
  treat about 10–15 as a hopeful price.
- **+2 alone is worth about 20.** The pair with no useful extras sold for 22. Last league, a
  +2 with junk sold for 20 in two hours.

### Why the later search misled you

The premium search in your screenshot asks for +2, **three** of six premium prefixes, *and*
a good suffix. Your best pairs have **two** of those prefixes. So the 100–150 div listings
were real, but they were one full tier rarer than what you were selling. Being "a bit better
than the 100-div pair" on one modifier doesn't make up for a missing prefix.

It also counts all six prefixes as equal. Your sales hint that they aren't:

- The 50 and 40 pairs had projectile damage plus Surpassing or projectile speed, and **no
  good flat damage**.
- Projectile damage T1 with cold T2, a good flat, sold for 20: no more than +2 alone.
- Last league, projectile damage T1 + speed T1 + pierce sold for 30 with *no levels at all*.
- Your searches don't look for Surpassing before the craft, yet it's on the best sale.

Six sales can't prove this. It's the most useful thing to test next.

### What each route really cost

| Route | Attempts | Projectile hits | Cost |
|---|---|---|---|
| Your original plan | 24 pairs | 2, both +2 | 56 div, so **about 28 div per +2** |
| Chaos spam | 1,581 chaos (63 div) | 7 by chaos: five +1, **two +2** | **7.9 div per hit, but about 32 per +2** |
| Hide cycle | 156 cycles (72 div) | **1**, a +2 | 72 div |

- **Chaos wasn't cheaper for +2.** Your 7.91 per hit counts +1 pairs, which sold for about 8.
  Your sheet's eighth hit came from the regal, not from chaos.
- **Counting everything, chaos about broke even.** The 13 pairs that got chaos (leaving out the
  two long hide-cycle pairs) cost 99 div and have earned 93, with two +1 pairs unsold.
- **The plan ran below 25%.** Two hits in 24 is 8%. The 25% simulation counts *any* projectile
  level and gives every miss a second look, while most of your pairs got one desecration.
  Your own notes put one look at 10% and two at 17%, so about 15% was a fairer
  expectation. Two in 24 is ordinary luck at 15%, and unlikely (4%) at 25%.

### The hide cycle: bad luck or bad math?

Mostly the odds, probably some luck.

- **One hit in 156** fits a true rate anywhere from about 0.02% to 3.5%. If it really were 3%,
  you'd do this badly 1 time in 20.
- **It clearly isn't what the simulator implies.** Your notes go from 10% to 17% with a second
  look. If both count the same target, that works out to roughly 8% per look, and at 8% a run like yours is a 1-in-20,000
  event. Either the simulator overrates this modifier on desecration, or its setup differs
  from what you did.
- **Losing the natural blockers matters little.** An ordinary glove has about 16 regular
  suffix families. Freeing two for the pool cuts your odds by maybe a tenth: 3% becomes about
  2.7%. It can't explain 0.6%.
- **Your weights explain your 3%.** Projectile levels are 1,000 of roughly 90,000 suffix weight
  (500 each for +1 and +2). Three options per cycle gives 3.3%. The same numbers predict about
  0.65% per chaos, close to the 0.46% you measured, so the weights look right.
- **That leaves the desecration itself.** You turned down no projectile offers, so 1 in 156 stands.
  At 3.3% that's about a 1-in-30 run. If one of the three options is always a desecrated-only
  modifier (my guess, not confirmed), the rate drops to 2.2% and your run to an ordinary 1 in 7.
- **Only half of any hits are +2.** So even at 2–3% per cycle, a +2 costs 30–40 div in cycles.

Your idea was sound. A cycle costs 0.46 div against 2.4 for Echoes, so it's a much cheaper
second look. It works as **one or two extra looks on every pair**, not 125 looks on one.

### A recording slip worth fixing

That pair is logged with 125 Omens of **Sinistral** Necromancy (prefix, 0.29 div each). Your
sheet says **Dextral** (suffix, 0.10), and the item agrees: its suffixes were the ones
replaced. Profit Forge therefore shows 94.6 div instead of about **70.5**. The figures here
use the corrected cost.

---

## What the wider evidence says

### Your own sales

From the 2026-12-17 backup: 281 sales over two leagues, before this batch.

- **Your asks are good on cheap items.** Under 5 div, sales came to 91% of the first ask. At
  5 div and up it was 81%. For the gloves it was 45%.
- **The score sorts, but it doesn't price.** On this league's Arc rings the median sale
  climbs with each score quartile (0.65 → 1.3 → 3 → 4 div). Inside the *top* quartile,
  sales run from 0.6 to 25 div. On the gloves, the 50-div pair scored *lower* than three
  others that sold for 20–40.
- **A few sales carry everything.** Last league the top 10% of sales made 84% of revenue.
- **One quiet night means little; six quiet pairs mean a lot.** Of 10 earlier sales at 20+ div
  with a believable date, 4 sold within 12 hours; the median was about 0.7 days.

### Your three screenshots, read again

**meetthemarket.gg: read the ratio, not the bar.** Bar length mostly shows how *common* a
modifier is. What you want is the share of items with it that are above the price mark. A
modifier that makes no difference would land around 5–7%.

| Modifier | Above mark / all with it | Share |
|---|---|---|
| **+levels of Projectile Skills** | 42 / 44 | **95%** |
| Surpassing chance | 16 / 54 | 30% |
| Cold + chaos resistance | 15 / 54 | 28% |
| **Projectile damage** | 20 / 83 | **24%** |
| Projectile speed (desecrated) | 10 / 56 | 18% |
| Attack speed | 121 / 1,025 | 12% |
| Flat fire · cold · physical | | 8.9 · 8.9 · 8.5% |
| Flat lightning | 244 / 3,223 | 7.6% |
| Critical hit chance | 107 / 1,476 | 7.2% |
| Life · evasion % | | 5.8 · 5.7% |
| Mana | 58 / 2,120 | 2.7% |

So the site did know +levels was the jackpot. Life and evasion rank high only because
they're everywhere. Two limits remain:

- The mark is 1,689 ex, **about 7 div** at your Dec 17 rate. It separates junk from decent
  and says nothing about 20 versus 200.
- It counts modifiers one at a time, and it counts listings, not sales.

The site found only 44 pairs with +levels on that base, against hundreds in your own searches
across all evasion gloves. Its sample is small, so trust the direction, not the counts.

**poe.ninja: compare shares with how easily each modifier rolls.** Your filter (Polished
Bracers, +levels, bow) matches **274 characters**: Acolyte of Chayula 46%, Deadeye 29%.

| On their gloves | Share | Roll weight* |
|---|---|---|
| Attack speed | 54% | — |
| Two projectile prefixes (names cut off, likely damage and speed) | 53%, 43% | — |
| Flat physical | 46% | 7,800 |
| Flat cold | 36% | 3,900 |
| Surpassing | 26% | — |
| Flat fire, flat lightning, life | not visible, so ≤ 26% | 3,900 for each element |

<sub>*Community estimates logged by the research skill in September, before 1.0.</sub>

- Physical rolls twice as often as cold but is worn only 1.3× as much. **Per roll, cold is
  the more wanted of the two.**
- Cold and fire roll equally often, and cold is worn more. That gap is demand.
- So physical + cold plus a projectile prefix suits this crowd. Fire + lightning is a
  different, smaller audience, even at T2/T2.

That's also the answer to "a low share may just mean unaffordable". You were right, and
the fix is to divide by rarity. The second fix is to load the page twice, once for everyone
and once for the top DPS or level band. Modifiers whose share *rises* with wealth are the
premium ones.

**Solved Exile: right idea, one buyer.** It says what *your* character gains: levels 21%,
exposure effect 7.8%, ignite magnitude 6.6%, each flat only 2–3.4%. For your build, three
good flats together (about 8.5%) are worth less than the level modifier alone. Two cautions:

- Those values are measured one at a time and then added up, so it can't show modifiers
  that multiply each other.
- Exposure, ignite and curse modifiers may need a different socketed rune than Kolr's Hunt.
  Check they can share an item with +levels before planning around them.

### Different builds want different gloves

| Buyer | Gloves they want | Source |
|---|---|---|
| Gas Arrow **Poison Pathfinder** | flat physical, +2 levels, attack speed; then projectile damage/speed | [Ninth Sky, 1.0, Dec 22](https://ninthskygames.com/en/poe2/guides/gas-arrow-poison-pathfinder) |
| Fubgun's Gas Arrow **Infiltrator** | flat fire, attack speed, **life, resistances** | Search summary only; the page blocked me |
| **Ice Shot Deadeye** | physical 57%, cold 51%, life 35%, +levels only 14% | Our September research, pre-1.0 |
| +levels bow wearers | the table above | Your screenshot |

Two "gas arrow" builds want nearly opposite gloves. "Projectile gloves" isn't a market;
each row here is. It also settles the flat-life question: **life matters to some bow
builds, but not visibly to the people wearing +levels.**

On timing, the Pathfinder guide puts "the expensive rare quiver, gloves and rings" **last**,
after a few cheaper key items. That supports your theory that glove buyers show up later.

### Two facts to correct before the next batch

- **Critical Damage Bonus no longer rolls on gloves in 1.0**; crit chance does. Several
  patch summaries agree, and your screenshot shows only 9 such pairs, tagged "crafted". Your
  searches accept either one, so some of the 100+ div comparables may have had it added
  with an **Essence of Hysteria**. You've seen those listings. It replaces a random modifier, so
  on an unfractured pair it risks the +2 about one time in three. Compare your pairs only with
  others that lack it.
- **Profit Forge's modifier data is from September** (game version 4.5.5.2), so it still
  offers that modifier on gloves. It needs a refresh for 1.0.

---

## A better model of value

Your instinct that value multiplies is right. In practice a price has four parts:

1. **The gate.** One modifier that decides whether a buyer looks at all. Here it's +2, worth
   about 20 div by itself. +1 is a different, cheaper market.
2. **The match.** How many of *one* build's other wants are present. Three wants from one
   build beat four wants spread over three builds.
3. **The dead weight.** Modifiers that buyer ignores. They cost you the slot.
4. **The ceiling: what it costs to make another.** Your +2 pairs cost about 30 div to
   produce and typically sell for about 21, because plenty of people can make them: you had
   226 listings to compete with. High prices survive only where the combination is
   *rare* as well as wanted.

Point 4 is most of the gap between 20 and 200. On Dec 19 your searches showed 226 pairs at
"+2 and at least 2 good", 115 at 3 and 43 at 4, while the price only went 18 → 22 → 33. So counting
"good" modifiers barely moves the price. *Which* ones they are does.

### When to stop fishing

Before the first cycle, work out two numbers:

- **What a hit must be worth:** cost per cycle ÷ chance per cycle. For the hide cycle, that's
  0.46 ÷ 3% = **15 div** if your 3% was right, and 0.46 ÷ 0.64% = **72 div** at the rate you
  measured. A +2 on that pair (fire T2, physical T2) fits your 18-div search.
- **When to stop believing the chance:** 2.3 ÷ chance per cycle. At 3% that's 76 cycles, or
  35 div. Nine times in ten you'd have hit by then, so a miss means the 3% was wrong.

What you've already spent doesn't belong in either number. The only question is whether the
*next* half divine is worth it.

---

## The pricing pass

1. **Find the saved search your pair passes**, and start from its price. That's your default
   ask, not a floor to negotiate up from.
2. **Go above it only for a reason you can search for.** Add the one modifier you think makes
   it special (Surpassing, say) at your roll, and look again. Every listing you compare with
   must have *no more* wanted modifiers than yours.
3. **Read the age of each listing, not just the price.** The cheapest match that has sat for
   two or more days has been refused at that price: it's your **ceiling**. One listed an
   hour ago tells you nothing yet.
4. **Write down the five cheapest and look again a day later.** The ones that vanished are the
   closest thing to sale prices you can get. (Some were delisted or repriced.)
5. **Cut on a schedule:** 20–25% after a day, the same again after two. These are my starting
   guesses; adjust them as you collect results.
6. **List similar pairs one or two at a time** so you don't undercut yourself.

**For the 150-div pair:** relist it around 13, the price of your "+1 and 3 good" search.

**For a new expensive craft, test the sale first.** Make or buy one or two, sell them, and
start the batch only once one has sold at a price that clears your cost per hit.

---

## What is safe for your account

This is my reading of the published terms, not legal advice.

| Action | Verdict | Why |
|---|---|---|
| AI or a script on the trade site, logged in or not | **No** | [Terms §7](https://www.pathofexile.com/legal/terms-of-use-and-privacy-policy) bars "any automated software or 'bots'" on the website, and data-extraction tools |
| Same, with a spare account | **No** | Same rule, and it could be linked to yours |
| Giving a tool your session cookie | **No** | It amounts to handing over your login |
| Official API for PoE2 listings | **Doesn't exist** | [Public stashes are "PoE1 only"](https://www.pathofexile.com/developer/docs/reference), and GGG isn't taking new applications |
| Official currency-exchange history | Allowed | Covers PoE2, hourly; currencies only, not rares |
| You copy an item in-game and paste it | **Fine** | One manual key press. It's what Profit Forge already runs on |
| You search trade; AI reads your screenshot or paste | Lowest risk | You do the browsing, nothing automated touches the site |
| Path of Building on your PC | **Fine** | Doesn't touch GGG |

**Other sites**

- **poe.ninja** refused my automated request today (403), and I didn't work around it. Its
  builds data was marked internal when we checked in September. The research skill reads
  those pages through a browser, so I'd switch it to screenshots or pasted text.
- **meetthemarket.gg** names Anthropic's crawler among those it blocks. Screenshots again.
- Neither involves your GGG account.

Your screenshots worked well for this. Three images gave me both tables above.

---

## Options

| | Option | Solves | Effort | Risk |
|---|---|---|---|---|
| **A** | Pricing pass, by hand | Asking 2–4× too much | None | None |
| **B** | Your saved price, shown as you type the ask | The same, automatically | Small–medium | None |
| **C** | A hit chance per search, and measured odds | "4× cost" that isn't | Small–medium | None |
| **D** | Comparables and price history | "What does this clear at?" | Medium | None |
| **E** | Buyer profiles in grading | Which combination, for whom | Medium | None |
| **F** | Research skill: buyer profiles from screenshots | Hours of research | Small | None |
| **G** | Path of Building bench | Combinations that compound | Large | None |
| **H** | A second price opinion | Sanity check | None | Low |

### B. Your saved price, at the moment you ask — build this first

Your saved searches already say what counts as a good modifier, at what minimum. When you
price a pair, Profit Forge could show: "passes **+2 & 2G: 18 div**, seen 3 days ago; misses
+2 & 3G by one". Typing 100 next to that is still allowed, but you'd know you're making a bet.

- **Two ways to get the rules.** The link of a trade search contains its filters, and I could
  read them locally without contacting GGG. That format is undocumented and may change, so
  the sturdier option is a short rule you set per search.
- It also shows when a saved price is old.

### C. A hit chance per search, and measured odds

The variant card divides one cost per hit (8.11) into every search. But 25% is the chance of
*any* projectile level, so "+2 & 4G, **4.07×**" compares a rare result with the cost of a
common one.

- **Each search gets its own chance**, typed or measured.
- **Measured** means counted from your own results: "2 of 24 reached +2 (likely 1–27%)".
  The range stops 2 in 24 from looking like a fact.
- **A batch line for loops:** cycles so far, spend so far, and the stop point.

### D. Comparables and price history

- **Paste a listing on an unsold item** to store it with its price and time. Profit Forge
  already reads asking prices from pastes. A day later, mark it *still there*, *gone* or
  *repriced*. After a few weeks you have a record of what clears, which no public site offers.
  *Verify first* that copying works on every listing you can view.
- **Keep every price check on a search.** Today each check overwrites the last one. The
  history would show glove prices moving as the league ages. It can't be backfilled.

### E. Buyer profiles in grading

- **Fix +1 versus +2.** Your searches separate them, but the grade doesn't: +1 counts as a
  premium with 85% of +2's credit. That's how a +1 pair scored 507, level with the +2 pairs.
- **Score against each build separately and show the best match:** "Ice Shot 3 of 4, Poison
  Pathfinder 1 of 4".
- **Show the nearest sold items** beside the score. "The five most similar sold for 15–22" is
  more honest than a predicted price.

### F. Extend the research skill

The current skill answers "what should I craft?" from demand. It doesn't ask what clears. Add
a second mode, used like this:

1. You give it 3–6 screenshots: poe.ninja for the slot (everyone, then the top band),
   meetthemarket for the base, Solved Exile for two or three characters.
2. It returns a one-page brief: the buyers, each one's gate and wants, rarity-adjusted
   premiums, dead weight, **the exact searches to run**, and a break-even price.
3. You run the searches and paste back what you see. It suggests an ask and a floor.

This replaces most of the half-day of reading. The searches stay yours.

### G. A Path of Building bench

This is the only option that properly answers "do these modifiers compound?" The PoE2
version of Path of Building ships a script for
[running without its window](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/dev/src/HeadlessWrapper.lua).
A local tool could load 5–10 published builds, try every pair and triple of glove modifiers
on each, and print the best combinations per build.

- **For:** no account, no website, reusable for every slot and every patch.
- **Against:** real setup work, and results are only as good as each build's settings. It
  measures damage, not price.
- **Cheaper test first:** in Solved Exile, compare three complete gloves on three characters
  by hand. If the rankings differ a lot from the simple sums, the bench is worth building.

### H. A second price opinion

- **[PoE Overlay II](https://www.poeoverlay.com/features/price-checker)** estimates rares
  with a model it says is "trained on real sales", and shows a range and a reliability
  rating. That's the data you lack. Free with ads.
- **[StashSage](https://rheinze08.github.io/StashSage/)** also estimates rares, but learns
  from *unsold listings*, so it shares the bias that caught you here.

Neither publishes accuracy, and expensive rares are where such models are weakest. To judge
one, run it on the nine pairs you sold.

### Who does what

| Work | You | AI | Profit Forge |
|---|---|---|---|
| Browsing trade, copying listings | ✔ | never | |
| Reading guides, building buyer profiles | | ✔ | |
| Rarity and break-even arithmetic | | ✔ | ✔ |
| Remembering prices, sales and what vanished | | | ✔ |
| Deciding the ask | ✔ | suggests | shows similar sales |

---

## Could Profit Forge suggest the price?

Your idea, from the third voice note: score items with weighted sums from two or three real
builds, record what each score level costs on trade, and have Profit Forge suggest a price per
build in a new pricing step. **Verdict: build the suggestion. Don't let the weighted sum
replace the grade, at least not yet.**

### I tested the weighted sum on your real pairs

I scored them with the weights in your screenshot. 1 means a perfect match between score order
and price order; 0 means none.

| How well it ranks sale prices | This batch (9 sold) | The six +2 pairs | Last league (11 sold) |
|---|---|---|---|
| Weighted sum, weights from your screenshot | 0.61 | 0.17 | 0.76 |
| Weighted sum, weights from the link you sent later | 0.76 | 0.17 | 0.78 |
| Profit Forge's current grade | 0.71 | 0.35 | **0.81** |
| Projectile level alone (+2, +1, none) | **0.83** | — | 0.52 |

- **It's about level with the grade you already have.** The later weights count projectile levels
  twice as heavily (105 against 50.6) and do better. Neither beats asking "+1 or +2?" on this batch.
- **It would have fed the anchor.** The +1 pair you listed at 150 scores **207** on the
  first weights, second of all eleven. On the later ones it still beats a +2 that sold for 22.
- **It has a blind spot.** Surpassing chance isn't among its modifiers, and that's the
  standout on your best sale.
- **Small numbers, one build.** These are your own character's weights. Two or three real
  buyers' weights may do better, and that's worth testing before building on it.

### Why a price can still be suggested

You asked whether this is a small stock market. Predicting where prices go would be. Saying
**what a buyer could get instead of your item, right now,** isn't. That's an appraisal, and it
only needs current listings.

A weighted search fits that well. If the cheapest pair at score 200 or more asks 25 div, a
buyer using those weights has no reason to pay you 100 for a 200. So the useful part isn't the
score. It's the **price ladder** beside it:

| Score at least | Cheapest few ask |
|---|---|
| 100 | ? |
| 150 | ? |
| 200 | ? |
| 250 | ? |

Higher rows can never be cheaper than lower ones, so placing an item between two is simple.

### How I'd shape it

1. **The gate stays separate from the score.** One ladder for +2, another for +1. DPS says a
   strong +1 equals a weak +2; your sales so far don't.
2. **One ladder per build, two or three builds.** Suggest the *highest* build's price, and name
   it: "Ice Shot 25, Gas Arrow 14". You only need one buyer.
3. **Record the third to fifth cheapest**, not the single cheapest, which is often a mistake
   or bait.
4. **Ask slightly under the ladder.** Listings are still asks, not sales.
5. **You type only the ladder prices.** The weights and minimums can probably be read from the
   pasted trade link. That worked for your count searches; I haven't tried a weighted one.
6. **Score the item from every weight, even if the search can't hold them all.** Drop the
   smallest weights from the search instead of splitting it. A prefix price and a suffix price
   don't add up to an item price.

**Two clocks.** Weights change with patches and the meta, so refresh them every week or two.
Prices go stale in hours, so refresh ladders at the start of a batch (still worth it?) and
again when pricing starts. Past roughly half a day, the app should ask for a refresh before it
suggests anything on an expensive item.

### The pricing step

A third batch stage, after crafting. Each open row shows, in this order:

1. **The suggested price first**, before any trade search. This is the anchor, so it has to come
   before you see the 200-div listings.
2. The score and price for each build, with a link to that build's search.
3. The saved search it passes, and what your most similar pairs sold for.
4. Your ask. Anything well above the suggestion is allowed, but noted as a bet.

**Repricing** works the same way: refresh the ladder, take the new suggestion. If you don't
want to refresh, a fallback cut of 10–20% depending on how long it has sat, rounded to the
nearest 5 for larger prices. Those percentages are guesses until your own history can set them.

### Replacing "premium, good, filler" with data

You want your own guess out of it. Two sources can do that, and on gloves **they mostly agree**
(0.86 on the same scale):

| Modifier | meetthemarket: share above the mark | Against a typical ~6% | Solved Exile DPS |
|---|---|---|---|
| +projectile levels | 95% | ~16× | 21% |
| Projectile damage | 24% | ~4× | 4.0% |
| Projectile speed | 18% | ~3× | 4.0% |
| **Attack speed** | **12%** | **~2×** | **5.3%** |
| Flat fire | 8.9% | ~1.5× | 3.4% |
| Flat cold · physical | 8.9 · 8.5% | ~1.5× | 2.2 · 2.4% |
| Flat lightning · crit chance | 7.6 · 7.2% | ~1.2× | 2.7 · 1.9% |

- **How to read the ratio.** Think of drawing gloves from a hat. Draw any pair: about 6 in 100 are
  expensive. Draw only from pairs *with attack speed*: 12 in 100 are. Attack speed doubled your
  chance. For projectile levels it's 95 in 100. The number to look at is "how many times the
  usual chance", never the length of the bar.
- **Attack speed's 12% is good, not bad.** It doesn't mean 12% of premium gloves have it. It means
  12% of gloves *with attack speed* are above the mark, about twice the usual rate. Both
  sources put it above every flat.
- **So flats were never premium.** That was the baseless-feeling assumption, and you were
  right to doubt it.
- **A simple rule to try:** 3× or more is premium, 1.5–3× good, below that filler. When the two
  sources disagree, look closer rather than averaging them.
- **Don't multiply the two together.** They measure overlapping things, so you'd count the same
  value twice. The mark is also only about 7 div, so it says little about expensive pairs.
- **poe.ninja usage becomes a check, not a score.** It mixes wanted with affordable. Filtering
  to Headhunter wearers helps with that.

### The ring example: the ratio finds your mana stacker

You were right that the ring page looks misleading: flat attack damage sits near the top. But that's
the bar length again. Overall, 44 of 1,273 rings are above the mark (3.5%, and the mark there is
about 143 div). Sorted by "times the usual chance":

| Prefix | Above / all with it | Times the usual |
|---|---|---|
| **% maximum mana (crafted)** | 6 / 34 | **5.1×** |
| Mana cost efficiency | 8 / 60 | 3.9× |
| Spell damage | 7 / 63 | 3.2× |
| Arcane Surge effect | 3 / 28 | 3.1× |
| Flat cold to attacks | 10 / 186 | 1.6× |
| Rarity | 9 / 253 | 1.0× |
| Flat mana · flat physical | 13 / 414 · 11 / 337 | 0.9× |

**Your moneymaker comes out first**, and the flats drop to average. The counts are small, so treat
it as a pointer.

Your other point stands: the page shows one modifier at a time. It can't show that flat mana is
worth much more *beside* % mana, or that caster and attack modifiers never belong together. That's
what a gate and per-build weights are for.

### What I'd push back on

- **More data won't fix the anchor by itself.** Your saved table already had good prices. What
  failed was that you didn't see it at the right moment. That's the cheapest thing to fix.
- **Exact scores can look more certain than they are.** Show a range, and how many sales back it.
- **Two or three builds per craft is real upkeep.** If you skip a refresh, the app must say
  "stale", not keep suggesting.
- **Judge it by results.** Save the suggestion with every item, even when you ignore it. After
  about 20 sales, compare it with your asks and the grade. If it doesn't win, drop it.

### Suggested order

1. **Show what's already saved** in the item row while pricing, with its age. This is useful
   whatever happens to the rest.
2. **Give searches real fields** instead of text like "+2 & 3G": the gate, how many good
   modifiers, and the link. Then an item can find its own search.
3. **Add the pricing stage**, with suggestions from those searches, and record each one.
4. **Test two other builds' weights** on the pairs already sold. No code needed.
5. **Add weighted ladders** only if step 4 beats the grade.

### Still open

- Weighted links for an Ice Shot character and an Arc mana stacker (rings have far more sales to
  test on).
- How fast do glove prices really fall? You estimated hours. Saved price checks would show it.

The build plan is [Weighted pricing](../prds/2026-12-22/weighted-pricing.md).

### Reference: your build's weights (Solved Exile, 2026-12-22)

From the screenshot. The link you sent later has other weights (projectile levels 105, attack speed
4.8, exposure 2.23, curse 2.49, projectile damage and speed 1.53, fire and physical 1.71, cold and
lightning 1.37).

Per point of each modifier; flat damage uses the average of its two numbers. The search minimum
was 200.

| Modifier | Weight | Modifier | Weight |
|---|---|---|---|
| +projectile levels | 50.6 | Damaging ailments faster | 0.993 |
| Attack speed | 5.08 | Deflection from evasion | 0.985 |
| Curse magnitudes | 2.95 | Critical damage bonus | 0.732 |
| Flat fire | 1.87 | Critical hit chance | 0.726 |
| Ignite magnitude | 1.82 | Damaging ailment duration | 0.432 |
| Ailment magnitude | 1.82 | Cold resistance (total) | 0.351 |
| Projectile damage | 1.61 | Energy shield (local) | 0.186 |
| Projectile speed | 1.61 | Strength (total) | 0.172 |
| Flat lightning, cold, physical | 1.49 | Life | 0.0858 |
| Exposure effect | 1.32 | Evasion, flat (local) | 0.068 |

Local defence percentages are all 0.15 or less, too small to matter.

---

## Before you start on amulets

Amulets repeat the same trap: one famous modifier and a few enormous listings. Check first:

- [ ] **Which levels?** "+all skills" and "+projectile skills" are different gates. In
      September, 80% of Ice Shot Deadeyes wore +projectile levels and 65% wore Spirit.
- [ ] **What else is on the ones at 200+?** If it's always levels *and* Spirit, levels alone
      isn't a 200-div item.
- [ ] **Odds.** The level modifiers on amulets share one small group (3,400 weight in
      September), so count your first 20 attempts before trusting a simulated rate.
- [ ] **Stale ceiling.** What does the cheapest pair of comparables that has sat for two
      days ask?
- [ ] **Break-even per outcome.** The price of the *most common* sellable result must beat its
      own cost per hit. Don't let the best result stand in for the typical one.
- [ ] **Stop point.** Decide the maximum cycles per item before the first one.
- [ ] **Sell one** before starting the batch.

---

## What I couldn't establish

- **Real sale prices.** No public source has them for PoE2 rares. This is why D matters.
- **Whether it was timing or price.** Price explains most of it, since the pairs sold much nearer your
  own table than your asks. Keeping price history (D) would settle the rest.
- **Current 1.0 glove prices.** Published guides quote 200–400+ div for finished pairs, but
  those are mostly asking prices or last league's sales, and some sites sell currency.
- **Whether projectile modifiers really beat flat damage.** Six +2 sales suggest it. Your next
  ten will say.
- **The true desecration rate**, and whether one option is always desecrated-only.
- **Merchant-tab repricing limits.** One guide mentions a cooldown on price changes; I
  couldn't confirm it.

## Sources

- GGG: [developer docs](https://www.pathofexile.com/developer/docs) · [API reference](https://www.pathofexile.com/developer/docs/reference) · [terms of use](https://www.pathofexile.com/legal/terms-of-use-and-privacy-policy)
- Gloves: [Guides Factory, updated for 1.0](https://guides-factory.com/guides/poe2-gloves-crafting-guide) (the "+1 is worth far less" quote; its prices are from 0.5) · [Ninth Sky Pathfinder](https://ninthskygames.com/en/poe2/guides/gas-arrow-poison-pathfinder)
- 1.0 glove modifier change: [patch notes mirror](https://www.poe2way.com/patch-notes/1.0.0/en) · [Kami Labs summary](https://kami-labs.fr/en/path-of-exile-2/patch-notes-path-of-exile-2-1-0/) (seen through search summaries; I didn't find the line in the part of the notes I read)
- Your data: the 2026-12-17 and 2026-12-22 exports and your two test sheets, read locally, nothing uploaded
- This repo: `docs/research/2026-09-22-deadeye-ice-shot.md`, the research skill's reference files
