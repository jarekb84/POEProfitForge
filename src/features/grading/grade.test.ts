import { describe, expect, it } from "vitest";
import type { DesiredModifier } from "@/domain/craft";
import { parseItemText } from "@/domain/item-text/parse";
import { effectiveTierOf, gradeWithRules, rollPosition, rulesVersion } from "./grade";
import { NO_LOOKUPS } from "./lookups";
import { DEFAULT_WEIGHTS, tierFactor, withDefaults } from "./weights";

const RESULT = parseItemText(`Item Class: Rings
Rarity: Rare
Doom Whorl
Topaz Ring
--------
Item Level: 79
--------
{ Implicit Modifier — Lightning, Resistance }
+25(20-30)% to Lightning Resistance (implicit)
--------
{ Prefix Modifier "Athlete's" (Tier: 2) — Life }
+119(100-119) to maximum Life
{ Prefix Modifier "Blazing" (Tier: 3) — Damage, Elemental, Fire }
Adds 12(11-16) to 22(19-24) Fire Damage to Attacks
{ Suffix Modifier "of the Yeti" (Tier: 4) — Elemental, Cold, Resistance }
+31(31-35)% to Cold Resistance
{ Suffix Modifier "of the Bear" (Tier: 6) — Attribute }
+10(9-12) to Strength
`);

/** A strength helmet with both armour prefixes at T1: what "premium" was coined for. */
const HELMET = parseItemText(`Item Class: Helmets
Rarity: Rare
Doom Crown
Elite Greathelm
--------
Item Level: 82
--------
{ Prefix Modifier "Impregnable" (Tier: 1) — Defences }
+221(191-221) to Armour
{ Prefix Modifier "Impenetrable" (Tier: 1) — Defences }
100(92-100)% increased Armour
{ Prefix Modifier "Prime" (Tier: 1) — Life }
+174(150-174) to maximum Life
{ Suffix Modifier "of the Magma" (Tier: 1) — Elemental, Fire, Resistance }
+45(41-45)% to Fire Resistance
{ Suffix Modifier "of the Ice" (Tier: 1) — Elemental, Cold, Resistance }
+45(41-45)% to Cold Resistance
{ Suffix Modifier "of the Bear" (Tier: 6) — Attribute }
+10 to Strength
`);

const mod = (
  over: Partial<DesiredModifier> & Pick<DesiredModifier, "template" | "affix">,
): DesiredModifier => ({ id: over.template, class: "good", ...over });

const W = DEFAULT_WEIGHTS;

describe("gradeWithRules", () => {
  const rules = {
    desiredMods: [
      mod({ template: "# to maximum Life", affix: "prefix", buildPct: 90 }),
      mod({ template: "#% to Cold Resistance", affix: "suffix", buildPct: 60 }),
      mod({ template: "#% increased Cold Damage", affix: "prefix", buildPct: 40 }),
      mod({ template: "# to Strength", affix: "suffix" }), // no build % → class points only
    ],
    outcomeTiers: [
      { id: "o1", name: "1P1S", minScore: 50 },
      { id: "o2", name: "2P2S", minScore: 200 },
    ],
  };

  it("scores class points + build %, scaled by tier and roll — never the raw value", () => {
    const g = gradeWithRules(rules, RESULT, W, NO_LOOKUPS, () => "2026-09-17T00:00:00Z");
    // Life: good 30 + 90 = 120, max-roll T2 → 0.85 → 102.
    // Cold res: 30 + 60 = 90, bottom-roll T4 → T4.5 → halfway 0.35→0.2 = 0.275 → 24.75 → 25.
    // Strength: 30 + 0, T6.33 → floor 0.2 → 6.
    expect(g.matches.map((m) => [m.template, m.effectiveTier, m.basePoints, m.credit])).toEqual([
      ["# to maximum Life", 2, 120, 102],
      ["#% to Cold Resistance", 4.5, 90, 25],
      ["# to Strength", 6.33, 30, 6],
    ]);
    // Three relevant → × 0.8: 133 × 0.8 = 106.4 → 106.
    expect(g.relevantCount).toBe(3);
    expect(g.relevantMultiplier).toBe(0.8);
    expect(g.premiumSynergy).toBe(1);
    expect(g.score).toBe(106);
    expect(g.missed.map((m) => m.template)).toEqual(["#% increased Cold Damage"]);
    expect(g.tierCounts).toEqual({ "2": 1, "4": 1, "6": 1 });
    expect(g.extraCount).toBe(1); // Blazing fire damage isn't in the wish list
    expect(g.suggestedTierId).toBe("o1");
    expect(g.gradedAt).toBe("2026-09-17T00:00:00Z");
  });

  it("labels the item by effective class: the tier walks a good down to okay, then filler", () => {
    const g = gradeWithRules(rules, RESULT, W, NO_LOOKUPS);
    expect(g.matches.map((m) => m.effectiveClass)).toEqual(["good", "okay", "filler"]);
    // The unlisted fire damage is trash.
    expect(g.counts).toEqual({ premium: 0, good: 1, okay: 1, filler: 1, trash: 1 });
    expect(g.label).toBe("G1 O1 F1 T1");
  });

  it("a low-build-% premium still clears a high-build-% good; a T4 premium is only a good", () => {
    const premium = {
      ...rules,
      desiredMods: rules.desiredMods.map((m) =>
        m.template === "# to maximum Life"
          ? { ...m, class: "premium" as const, buildPct: 3 }
          : m.template === "#% to Cold Resistance"
            ? { ...m, class: "premium" as const }
            : m,
      ),
    };
    const g = gradeWithRules(premium, RESULT, W, NO_LOOKUPS);
    const [life, cold] = g.matches;
    // 120 + 3 = 123 × 0.85 = 104.55 → 105: more than the 90% good's 102.
    expect(life).toMatchObject({ basePoints: 123, credit: 105, effectiveClass: "premium" });
    // Premium at T4.5: (120 + 60) × 0.275 = 49.5 → 50, and it is a good on this item.
    expect(cold).toMatchObject({ credit: 50, effectiveClass: "good" });
    expect(g.counts.premium).toBe(1);
    expect(g.premiumSynergy).toBe(1);
  });

  it("premiums together multiply their credits; the relevant count multiplies the whole", () => {
    const helmetRules = {
      desiredMods: [
        mod({ template: "# to Armour", affix: "prefix", buildPct: 31, class: "premium" }),
        mod({ template: "#% increased Armour", affix: "prefix", buildPct: 42, class: "premium" }),
        mod({ template: "# to maximum Life", affix: "prefix", buildPct: 64 }),
        mod({ template: "#% to Fire Resistance", affix: "suffix", buildPct: 35 }),
        mod({ template: "#% to Cold Resistance", affix: "suffix", buildPct: 35 }),
        mod({ template: "# to Strength", affix: "suffix", class: "filler" }),
      ],
    };
    const g = gradeWithRules(helmetRules, HELMET, W, NO_LOOKUPS);
    expect(g.matches.map((m) => m.credit)).toEqual([151, 162, 94, 65, 65, 2]);
    expect(g.counts).toEqual({ premium: 2, good: 3, okay: 0, filler: 1, trash: 0 });
    expect(g.label).toBe("P2 G3 F1");
    // (151 + 162) × 1.5 + 94 + 65 + 65 + 2 = 695.5; six relevant × 1.5 = 1043.25 → 1043.
    expect(g.premiumSynergy).toBe(1.5);
    expect(g.relevantMultiplier).toBe(1.5);
    expect(g.score).toBe(1043);

    // Only one armour prefix wished for: no synergy, five relevant.
    const one = { desiredMods: helmetRules.desiredMods.slice(1) };
    const h = gradeWithRules(one, HELMET, W, NO_LOOKUPS);
    expect(h.premiumSynergy).toBe(1);
    expect(h.relevantMultiplier).toBe(1.25);
    expect(h.counts.trash).toBe(1);
  });

  it("a listed trash modifier earns nothing and is not relevant", () => {
    const g = gradeWithRules(
      {
        desiredMods: [
          mod({ template: "# to maximum Life", affix: "prefix", buildPct: 90 }),
          mod({ template: "# to Strength", affix: "suffix", buildPct: 50, class: "trash" }),
        ],
      },
      RESULT,
      W,
      NO_LOOKUPS,
    );
    expect(g.matches[1]).toMatchObject({ credit: 0, basePoints: 0, effectiveClass: "trash" });
    expect(g.relevantCount).toBe(1);
    expect(g.counts.trash).toBe(3); // the listed one plus two unlisted
  });

  it("flavour text stored as a modifier before 1.26.2 is not trash", () => {
    const text = "Build the mind, so that it may serve.";
    const line = { raw: text, text, template: text, values: [], ranges: [] };
    const stored = {
      ...RESULT,
      modifiers: [...RESULT.modifiers, { kind: "explicit" as const, tags: [], lines: [line] }],
    };
    const trash = (item: typeof RESULT) => gradeWithRules(rules, item, W, NO_LOOKUPS).counts.trash;
    expect(trash(stored)).toBe(trash(RESULT));
  });

  it("a hybrid wish needs every part on the same modifier", () => {
    const hybrid = parseItemText(`Item Class: Helmets
Rarity: Rare
X
Elite Greathelm
--------
Item Level: 82
--------
{ Prefix Modifier "Girded" (Tier: 1) — Defences, Life }
42(39-42)% increased Armour
+49(42-49) to maximum Life
{ Prefix Modifier "Impenetrable" (Tier: 1) — Defences }
100(92-100)% increased Armour
`);
    const rules = {
      desiredMods: [
        mod({ template: "#% increased Armour / # to maximum Life", affix: "prefix" }),
        mod({ template: "#% increased Armour", affix: "prefix" }),
      ],
    };
    const g = gradeWithRules(rules, hybrid, W, NO_LOOKUPS);
    expect(g.matches.map((m) => [m.template, m.modifierIndex])).toEqual([
      ["#% increased Armour / # to maximum Life", 0],
      ["#% increased Armour", 1],
    ]);
    // Without the hybrid line the two-part wish misses; the plain wish still takes the hybrid.
    const plain = gradeWithRules(rules, HELMET, W, NO_LOOKUPS);
    expect(plain.missed.map((m) => m.template)).toEqual([
      "#% increased Armour / # to maximum Life",
    ]);
  });

  it("matches a stat that landed as the other affix, and says so", () => {
    // The wish list guessed prefix; the ring has cold resistance as a suffix.
    const g = gradeWithRules(
      { desiredMods: [mod({ template: "#% to Cold Resistance", affix: "prefix", buildPct: 100 })] },
      RESULT,
      W,
      NO_LOOKUPS,
    );
    expect(g.matches).toHaveLength(1);
    expect(g.matches[0]).toMatchObject({ affix: "prefix", landedAffix: "suffix", tier: 4 });
  });

  it("matches the desecrated '+1 to Level of all Melee Skills' suffix wished for as a prefix", () => {
    const gloves = parseItemText(`Item Class: Gloves
Rarity: Rare
Foe Talons
Ornate Cuffs
--------
Item Level: 82
--------
{ Prefix Modifier "Flaring" (Tier: 1) — Damage, Physical, Attack }
Adds 12(12-19) to 30(22-32) Physical Damage to Attacks
{ Desecrated Suffix Modifier "of Combat" (Tier: 2) — Attack }
+1 to Level of all Melee Skills
`);
    const g = gradeWithRules(
      {
        desiredMods: [
          mod({
            template: "# to Level of all Melee Skills",
            affix: "prefix",
            buildPct: 1,
            class: "premium",
          }),
        ],
      },
      gloves,
      W,
      NO_LOOKUPS,
    );
    expect(g.missed).toEqual([]);
    // Fixed-value mod: no range, so the tier stands as-is (T2 → 0.85 × 121 = 102.85 → 103).
    expect(g.matches[0]).toMatchObject({
      landedAffix: "suffix",
      roll: undefined,
      credit: 103,
      effectiveClass: "premium",
    });
  });

  it("matches through a stat resolver when the text differs but the stat is the same", () => {
    const lookups = {
      ...NO_LOOKUPS,
      stat: (t: string) => (t.includes("Cold Resistance") ? "cold_res" : undefined),
    };
    const g = gradeWithRules(
      {
        desiredMods: [
          mod({
            template: "+#% to Cold Resistance (alt text)",
            affix: "suffix",
            statRef: "cold_res",
            buildPct: 100,
          }),
        ],
      },
      RESULT,
      W,
      lookups,
    );
    expect(g.matches).toHaveLength(1);
  });

  it("gives partial credit when tiers are unknown, one step down the ladder", () => {
    const plain = parseItemText(
      "Item Class: Rings\nRarity: Rare\nX\nTopaz Ring\n--------\nItem Level: 79\n--------\n+100 to maximum Life\n",
    );
    const g = gradeWithRules(
      { desiredMods: [mod({ template: "# to maximum Life", affix: "prefix", buildPct: 100 })] },
      plain,
      W,
      NO_LOOKUPS,
    );
    // 130 × 0.7 = 91; one relevant × 0.8 = 72.8 → 73.
    expect(g.matches[0]).toMatchObject({ credit: 91, effectiveClass: "okay" });
    expect(g.score).toBe(73);
    expect(g.tierCounts).toEqual({ "?": 1 });
  });

  it("fingerprints rules and weights so any change is detectable", () => {
    const a = rulesVersion(rules);
    expect(rulesVersion(rules)).toBe(a);
    expect(rulesVersion(rules, withDefaults({ tierFactorFloor: 0.25 }))).not.toBe(a);
    expect(
      rulesVersion({
        ...rules,
        desiredMods: rules.desiredMods.map((m, i) =>
          i === 0 ? { ...m, class: "premium" as const } : m,
        ),
      }),
    ).not.toBe(a);
  });
});

describe("roll within tier", () => {
  const ring = (life: number) =>
    parseItemText(
      `Item Class: Rings\nRarity: Rare\nX\nTopaz Ring\n--------\nItem Level: 79\n--------\n{ Prefix Modifier "Athlete's" (Tier: 2) — Life }\n+${life}(100-119) to maximum Life\n`,
    );
  it("reads the position inside the advertised range", () => {
    expect(rollPosition(ring(119).modifiers[0] as never)).toBe(1);
    expect(rollPosition(ring(100).modifiers[0] as never)).toBe(0);
    expect(rollPosition(RESULT.modifiers[1] as never)).toBeCloseTo((1 / 5 + 3 / 5) / 2); // hybrid, averaged
  });
  it("nudges the tier toward the next one on a low roll — a bottom-range T2 is a T2.5", () => {
    expect(effectiveTierOf(2, 1)).toBe(2);
    expect(effectiveTierOf(2, 0)).toBe(2.5);
    expect(effectiveTierOf(2, undefined)).toBe(2);
    expect(effectiveTierOf(undefined, 1)).toBeUndefined();
  });
  it("a max-roll T2 outscores a min-roll T2, which still beats a max-roll T3", () => {
    const rules = {
      desiredMods: [mod({ template: "# to maximum Life", affix: "prefix", buildPct: 100 })],
    };
    const hi = gradeWithRules(rules, ring(119), W, NO_LOOKUPS).matches[0]?.credit;
    const lo = gradeWithRules(rules, ring(100), W, NO_LOOKUPS).matches[0]?.credit;
    expect(hi).toBe(111); // 130 × 0.85 = 110.5
    expect(lo).toBe(91); // 130 × 0.7
    expect(lo).toBeGreaterThan(Math.round(tierFactor(3) * 130));
  });
});
