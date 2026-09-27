import { describe, expect, it } from "vitest";
import { sortRows } from "./sort";

type Row = { id: string; n?: number; s?: string };
const by = { n: (r: Row) => r.n, s: (r: Row) => r.s };
const ids = (rows: Row[]) => rows.map((r) => r.id).join(" ");

describe("sortRows", () => {
  const rows: Row[] = [
    { id: "a", n: 2, s: "Ring 10" },
    { id: "b", s: "ring 9" },
    { id: "c", n: 10, s: "Amulet" },
    { id: "d", n: 2 },
  ];

  it("keeps the default order with no sort", () => {
    expect(ids(sortRows(rows, by, undefined))).toBe("a b c d");
  });

  it("sorts numbers numerically, ties in default order, missing values last both ways", () => {
    expect(ids(sortRows(rows, by, { key: "n", dir: 1 }))).toBe("a d c b");
    expect(ids(sortRows(rows, by, { key: "n", dir: -1 }))).toBe("c a d b");
  });

  it("sorts text case-insensitively with numbers inside read as numbers", () => {
    expect(ids(sortRows(rows, by, { key: "s", dir: 1 }))).toBe("c b a d");
    expect(ids(sortRows(rows, by, { key: "s", dir: -1 }))).toBe("a b c d");
  });
});
