import { expect, it } from "vitest";
import { activeFilters } from "./trade-query";

it("a filter left on Any asks for nothing; one with a bound says only that", () => {
  const filters = {
    trade_filters: { filters: { price: { option: null, min: 5 }, sale_type: { option: null } } },
    misc_filters: { filters: { corrupted: { option: "false" }, mirrored: {} } },
    req_filters: { disabled: true, filters: { lvl: { max: 80 } } },
  };
  expect(activeFilters({ stats: [], filters })).toEqual([
    { key: "trade_filters.price", value: { min: 5 } },
    { key: "misc_filters.corrupted", value: { option: "false" } },
  ]);
});
