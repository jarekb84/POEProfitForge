import { describe, expect, it } from "vitest";
import { describeSimulation } from "./simulation";
import sample from "./simulation.sample.json";

describe("describeSimulation", () => {
  it("reads steps, starting rarity and save time from a real Craft of Exile export", () => {
    expect(describeSimulation(JSON.stringify(sample))).toEqual({
      steps: 5,
      start: "magic",
      modifiedAt: new Date(1790530310060).toISOString(),
    });
  });

  it("flags text that isn't JSON, since the simulator would not import it", () => {
    expect(describeSimulation("32% for 4 affixes")).toBeUndefined();
    expect(describeSimulation("{}")).toEqual({});
  });
});
