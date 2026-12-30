import { expect, it, vi } from "vitest";
import { kept } from "./kept";

it("does the work once for the same inputs, and lets go of the oldest", () => {
  const work = vi.fn((list: number[], by: number) => list.map((n) => n * by));
  const times = kept(work, 2);
  const list = [1, 2];
  expect(times(list, 2)).toBe(times(list, 2));
  expect(work).toHaveBeenCalledTimes(1);
  // An equal list that isn't the same one is another input: what it holds may differ later.
  expect(times([1, 2], 2)).not.toBe(times(list, 2));
  times(list, 3);
  times(list, 2);
  expect(work).toHaveBeenCalledTimes(3);
  times([9], 1);
  times(list, 3);
  expect(work).toHaveBeenCalledTimes(5);
});
