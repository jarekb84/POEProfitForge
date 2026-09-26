import { describe, expect, it } from "vitest";
import type { OutcomeTier } from "@/domain/entities";
import { tierSections } from "./tierGroups";

const tier = (id: string, groupId?: string): OutcomeTier => ({ id, name: id, groupId });
const ids = (s: { rows: OutcomeTier[] }) => s.rows.map((t) => t.id);

describe("tierSections", () => {
  it("puts ungrouped tiers first, then each group in order, keeping tier order", () => {
    const tiers = [tier("a", "ev"), tier("b"), tier("c", "ar"), tier("d", "ev")];
    const groups = [
      { id: "ar", name: "Armour" },
      { id: "ev", name: "Evasion" },
    ];
    const s = tierSections(tiers, (t) => t, groups);
    expect(s.map((x) => x.group?.name)).toEqual([undefined, "Armour", "Evasion"]);
    expect(s.map(ids)).toEqual([["b"], ["c"], ["a", "d"]]);
  });

  it("never loses a tier whose group was removed", () => {
    const s = tierSections([tier("a", "gone")], (t) => t, []);
    expect(s.map(ids)).toEqual([["a"]]);
  });

  it("keeps an empty group so tiers can be added under it", () => {
    const s = tierSections([], (t: OutcomeTier) => t, [{ id: "g", name: "G" }]);
    expect(s).toEqual([{ group: { id: "g", name: "G" }, rows: [] }]);
  });
});
