import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/db/schema";

export const SETTING_KEYS = {
  league: "league",
  smallUnit: "smallUnit",
  lastView: "lastView",
} as const;

export const DEFAULT_LEAGUE = "Standard";

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const row = await db.settings.get(key);
  return row === undefined ? fallback : (row.value as T);
}

export async function setSetting<T>(key: string, value: T): Promise<void> {
  await db.settings.put({ key, value });
}

/** Live-updating setting value; `fallback` until the row exists. */
export function useSetting<T>(key: string, fallback: T): T {
  const row = useLiveQuery(() => db.settings.get(key), [key]);
  return row === undefined ? fallback : (row.value as T);
}

export function useLeague(): string {
  return useSetting<string>(SETTING_KEYS.league, DEFAULT_LEAGUE);
}
