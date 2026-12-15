// The low end of every projection: the share of its asking price an item is assumed to fetch. One settings row.
import { SETTING_KEYS, setSetting, useSetting } from "@/features/settings/settings.repo";

/** Percent of the asking price at the low end, until the user sets another. */
export const DEFAULT_FLOOR_PCT = 50;

/** A stored value (a backup can carry anything) as a whole percent, 0–100. */
function floorPct(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.min(100, Math.max(0, Math.round(value)))
    : DEFAULT_FLOOR_PCT;
}

/** The low end's share of the asking price, as a fraction: 0.5. */
export function useProjectionFloor(): number {
  return floorPct(useSetting<unknown>(SETTING_KEYS.projectionFloor, DEFAULT_FLOOR_PCT)) / 100;
}

export const setProjectionFloorPct = (pct: number) =>
  setSetting(SETTING_KEYS.projectionFloor, floorPct(pct));
