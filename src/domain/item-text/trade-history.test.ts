// What the trade site's sales history says, read back from what the page script copies.
import { describe, expect, it } from "vitest";
import { looksLikeTradeHistory, parseTradeHistory } from "./trade-history";

const copied = (...sales: object[]) =>
  JSON.stringify({ profitForge: "trade-history", league: "PoE2 - Conquerors of Wraeclast", sales });
const row = (over: object = {}) => ({
  item: "Phoenix Spiral Amethyst Ring",
  price: "65x",
  currency: "Chaos Orb",
  time: "December 23, 2026 at 5:22:41 PM",
  ago: "4 minutes ago",
  ...over,
});

describe("parseTradeHistory", () => {
  it("reads the league, the price and the local time to the second", () => {
    const text = copied(row(), row({ price: "1,200x", time: "December 23, 2026 at 12:39:30 AM" }));
    expect(looksLikeTradeHistory(text)).toBe(true);
    expect(parseTradeHistory(text)).toEqual({
      league: "Conquerors of Wraeclast",
      unread: [],
      sales: [
        {
          item: "Phoenix Spiral Amethyst Ring",
          price: { amount: 65, currency: "Chaos Orb" },
          soldAt: new Date(2026, 11, 23, 17, 22, 41).toISOString(),
        },
        {
          item: "Phoenix Spiral Amethyst Ring",
          price: { amount: 1200, currency: "Chaos Orb" },
          soldAt: new Date(2026, 11, 23, 0, 39, 30).toISOString(),
        },
      ],
    });
  });

  it("names the rows it can't read, and never guesses which number is the month", () => {
    const read = parseTradeHistory(
      copied(row({ time: "10/12/2026, 17:22:41" }), row({ price: undefined }), row({ time: "" })),
    );
    expect(read.sales).toEqual([]);
    expect(read.unread).toHaveLength(3);
    expect(parseTradeHistory('{"profitForge":"trade-history","sales":[{')).toEqual({
      sales: [],
      unread: [],
    });
  });
});
