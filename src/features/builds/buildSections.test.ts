import { describe, expect, it } from "vitest";
import type { OutcomeTier } from "@/domain/entities";
import { buildSections } from "./buildSections";

const tier = (id: string, buildId?: string): OutcomeTier => ({ id, name: id, buildId });
const ids = (s: { rows: OutcomeTier[] }) => s.rows.map((t) => t.id);

describe("buildSections", () => {
  it("puts the craft's own searches first, then each build in order, keeping search order", () => {
    const tiers = [tier("a", "ev"), tier("b"), tier("c", "ar"), tier("d", "ev")];
    const builds = [
      { id: "ar", name: "Armour" },
      { id: "ev", name: "Evasion" },
    ];
    const s = buildSections(tiers, (t) => t, builds);
    expect(s.map((x) => x.build?.name)).toEqual([undefined, "Armour", "Evasion"]);
    expect(s.map(ids)).toEqual([["b"], ["c"], ["a", "d"]]);
  });

  it("never loses a search whose build was removed", () => {
    const s = buildSections([tier("a", "gone")], (t) => t, []);
    expect(s.map(ids)).toEqual([["a"]]);
  });

  it("keeps an empty build so searches can be added under it", () => {
    const s = buildSections([], (t: OutcomeTier) => t, [{ id: "g", name: "G" }]);
    expect(s).toEqual([{ build: { id: "g", name: "G" }, rows: [] }]);
  });
});
