import { describe, expect, it } from "vitest";
import type { Item } from "@/domain/batch";
import type { Craft, Variant } from "@/domain/craft";
import { parseItemText } from "@/domain/item-text/parse";
import type { PriceSnapshot } from "@/domain/snapshot";
import { costPerHit } from "@/features/variants/projectedCost";
import { recentAverageBaseCost, variantSpread } from "./spread";

const craft: Craft = {
  id: "c",
  name: "c",
  links: [],
  desiredMods: [],
  outcomeTiers: [
    {
      id: "t1",
      name: "2P2S",
      observed: {
        price: { amount: 5, currency: "Divine Orb", divine: 5, snapshotId: "s" },
        at: "2026-09-10T00:00:00Z",
      },
    },
    { id: "t2", name: "3P3S" },
  ],
  createdAt: "",
  updatedAt: "",
  archived: false,
};
const variant: Variant = {
  id: "v",
  craftId: "c",
  name: "v",
  baseLinks: [],
  standard: [{ currency: "Perfect Regal Orb", qty: 1 }],
  situational: [],
  createdAt: "",
  updatedAt: "",
  archived: false,
};
const snapshot: PriceSnapshot = {
  id: "s2",
  takenAt: "2026-09-17T00:00:00Z",
  league: "Forbidden Rites",
  rates: { "Perfect Regal Orb": 0.5, "Exalted Orb": 0.0025 },
  source: "market",
};
const base = parseItemText(
  "Item Class: Rings\nRarity: Normal\nTopaz Ring\n--------\nItem Level: 80\n",
);
const item = (divine: number, at: string): Item => ({
  id: at,
  batchId: "b",
  variantId: "v",
  craftId: "c",
  status: "base",
  base,
  basePrice: { amount: divine * 400, currency: "Exalted Orb", divine, snapshotId: "s" },
  acquiredAt: at,
  applications: [],
  createdAt: at,
  updatedAt: at,
});

describe("variantSpread", () => {
  it("uses the base estimate when set, and prices tiers as a multiple of cost", () => {
    const s = variantSpread(
      craft,
      { ...variant, baseEstimate: { amount: 200, currency: "Exalted Orb" } },
      [],
      snapshot,
    );
    expect(s.costDivine).toBeCloseTo(1);
    expect(s.baseSource).toBe("estimate");
    expect(s.tiers[0]?.multiple).toBeCloseTo(5);
    expect(s.tiers[0]?.marginDivine).toBeCloseTo(4);
    expect(s.tiers[0]?.observedAt).toBe("2026-09-10T00:00:00Z");
    expect(s.tiers[1]?.multiple).toBeUndefined();
    expect(s.costObservedAt).toBe(snapshot.takenAt);
  });

  it("weighs a hit's price against the cost of one hit, not one attempt", () => {
    const s = variantSpread(
      craft,
      { ...variant, baseEstimate: { amount: 200, currency: "Exalted Orb" }, hit: { chance: 0.2 } },
      [],
      snapshot,
    );
    // 1 div an attempt, one in five hits: 5 div a hit, and the 5 div tier only breaks even.
    expect(s.costDivine).toBeCloseTo(1);
    expect(s.costPerHitDivine).toBeCloseTo(5);
    expect(s.tiers[0]?.multiple).toBeCloseTo(1);
    expect(s.tiers[0]?.marginDivine).toBeCloseTo(0);
    // Without a chance every attempt is a hit, and nothing is divided.
    expect(variantSpread(craft, variant, [], snapshot).costPerHitDivine).toBeUndefined();
  });

  it("puts 4 div at a 21 % hit chance at about 19 div a hit", () => {
    expect(costPerHit(4, 0.21)).toBeCloseTo(19.05, 2);
    expect(costPerHit(4, undefined)).toBeUndefined();
    expect(costPerHit(4, 0)).toBeUndefined();
  });

  it("leaves base searches out of the spread", () => {
    const withBase: Craft = {
      ...craft,
      outcomeTiers: [
        {
          id: "b",
          name: "Armour base",
          base: true,
          observed: {
            price: { amount: 50, currency: "Divine Orb", divine: 50, snapshotId: "s" },
            at: "2026-09-10T00:00:00Z",
          },
        },
        ...craft.outcomeTiers,
      ],
    };
    const s = variantSpread(withBase, variant, [], snapshot);
    expect(s.tiers.map((t) => t.tier.id)).toEqual(["t1", "t2"]);
  });

  it("falls back to recent batches for the base cost", () => {
    const s = variantSpread(
      craft,
      variant,
      [item(0.2, "2026-09-01"), item(0.4, "2026-09-02")],
      snapshot,
    );
    expect(s.baseSource).toBe("recent batches");
    expect(s.baseDivine).toBeCloseTo(0.3);
    expect(s.costDivine).toBeCloseTo(0.8);
  });

  it("names an observation from another league instead of comparing it", () => {
    const est = { ...variant, baseEstimate: { amount: 200, currency: "Exalted Orb" } };
    const s = variantSpread(craft, est, [], snapshot, (id) =>
      id === "s" ? "Runes of Aldur" : undefined,
    );
    expect(s.tiers[0]?.priceDivine).toBe(5);
    expect(s.tiers[0]?.observedLeague).toBe("Runes of Aldur");
    expect(s.tiers[0]?.multiple).toBeUndefined();
    expect(s.tiers[0]?.marginDivine).toBeUndefined();
    // Same league: compared as usual, and no league is named.
    const same = variantSpread(craft, est, [], snapshot, () => "Forbidden Rites");
    expect(same.tiers[0]?.observedLeague).toBeUndefined();
    expect(same.tiers[0]?.multiple).toBeCloseTo(5);
  });

  it("reports unpriced materials rather than pretending they are free", () => {
    const s = variantSpread(craft, variant, [], { ...snapshot, rates: {} });
    expect(s.missing).toEqual(["Perfect Regal Orb"]);
    expect(s.baseSource).toBe("none");
  });
});

describe("variantSpread with builds", () => {
  const seen = (divine: number) => ({
    price: { amount: divine, currency: "Divine Orb", divine, snapshotId: "s" },
    at: "2026-09-20T00:00:00Z",
  });
  const withBuilds: Craft = {
    ...craft,
    builds: [
      { id: "ar", name: "Armour" },
      { id: "ev", name: "Evasion" },
    ],
    outcomeTiers: [
      { id: "loose", name: "any", observed: seen(3) },
      { id: "arBase", name: "armour base", buildId: "ar", base: true, observed: seen(0.5) },
      { id: "ar2", name: "armour 2 good", buildId: "ar", observed: seen(4) },
      { id: "ev2", name: "evasion 2 good", buildId: "ev", observed: seen(6) },
    ],
  };
  const general = variant; // 0.5 div of materials, no estimate
  const armour: Variant = { ...variant, id: "va", buildId: "ar" };

  it("prices a bound variant against its build only, with the build's base search as base", () => {
    const s = variantSpread(withBuilds, armour, [], snapshot, undefined, [general, armour]);
    expect(s.build?.id).toBe("ar");
    expect(s.sections.map((x) => x.build?.id)).toEqual(["ar"]);
    expect(s.tiers.map((t) => t.tier.id)).toEqual(["ar2"]);
    expect(s.baseSource).toBe("build base search");
    expect(s.costDivine).toBeCloseTo(1);
    expect(s.tiers[0]?.multiple).toBeCloseTo(4);
  });

  it("leaves a build with its own variant out of the general one, and names it", () => {
    const s = variantSpread(withBuilds, general, [], snapshot, undefined, [general, armour]);
    expect(s.sections.map((x) => x.build?.id)).toEqual([undefined, "ev"]);
    expect(s.elsewhere.map((b) => b.id)).toEqual(["ar"]);
  });

  it("gives each build its own base cost in the general variant", () => {
    const s = variantSpread(withBuilds, general, [], snapshot);
    const ar = s.sections.find((x) => x.build?.id === "ar");
    const ev = s.sections.find((x) => x.build?.id === "ev");
    // Armour has a base search at 0.5 div; Evasion has none and no batches to go by.
    expect(ar?.costDivine).toBeCloseTo(1);
    expect(ar?.baseSource).toBe("build base search");
    expect(ev?.costDivine).toBeCloseTo(0.5);
    expect(ev?.baseSource).toBe("none");
  });

  it("lets a typed estimate beat the build's base search", () => {
    const est = { ...armour, baseEstimate: { amount: 200, currency: "Exalted Orb" } };
    const s = variantSpread(withBuilds, est, [], snapshot);
    expect(s.baseSource).toBe("estimate");
    expect(s.baseDivine).toBeCloseTo(0.5);
  });

  it("prices a variant by its own base search, never by another base of its build", () => {
    // Magic boots with the premium mod already on cost far more than plain ones.
    const twoBases: Craft = {
      ...withBuilds,
      outcomeTiers: [
        { id: "msBase", name: "30% MS base", buildId: "ar", base: true, observed: seen(4) },
        { id: "plain", name: "plain base", buildId: "ar", base: true },
        ...withBuilds.outcomeTiers,
      ],
    };
    const onMs = variantSpread(twoBases, { ...armour, baseSearchId: "msBase" }, [], snapshot);
    expect(onMs.baseSource).toBe("base search");
    expect(onMs.baseSearch?.id).toBe("msBase");
    expect(onMs.costDivine).toBeCloseTo(4.5);
    // The plain base has no price yet: no figure, rather than the MS base's 4 div.
    const onPlain = variantSpread(twoBases, { ...armour, baseSearchId: "plain" }, [], snapshot);
    expect(onPlain.baseSource).toBe("none");
    expect(onPlain.costDivine).toBeCloseTo(0.5);
  });

  it("ignores a build base price seen in another league", () => {
    const s = variantSpread(withBuilds, armour, [], snapshot, () => "Runes of Aldur");
    expect(s.baseSource).toBe("none");
  });
});

describe("recentAverageBaseCost", () => {
  it("averages only the most recent priced items", () => {
    const items = [item(10, "2026-01-01"), item(1, "2026-09-01"), item(3, "2026-09-02")];
    expect(recentAverageBaseCost(items, 2)).toBeCloseTo(2);
    expect(recentAverageBaseCost([])).toBeUndefined();
  });
});
