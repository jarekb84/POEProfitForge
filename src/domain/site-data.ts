/**
 * What the scripts on poe.ninja and meetthemarket.gg copy (public/scripts):
 * one filter list, or one page of modifiers with their counts. Comes off the
 * clipboard, so every field is checked.
 */
import type { PremiumReading, UsageReading } from "./worth";

const MARK = /^\s*\{"profitForge":"(ninja-list|premium-page)"/;

export const looksLikeSiteData = (text: string): boolean => MARK.test(text);

export type SiteData =
  | { usage: Omit<UsageReading, "at"> }
  | { premium: Omit<PremiumReading, "at"> }
  | { problem: string };

type Fields = Record<string, unknown>;
const fields = (v: unknown): Fields => (v && typeof v === "object" ? (v as Fields) : {});
const str = (v: unknown): string | undefined => (typeof v === "string" && v ? v : undefined);
/** A count or a share: never negative. */
const num = (v: unknown): number | undefined =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : undefined;

/** More than any page lists. */
const MOST = 1000;

export function parseSiteData(text: string): SiteData {
  let data: Fields;
  try {
    data = fields(JSON.parse(text));
  } catch {
    return { problem: "That copy is cut short: copy it again." };
  }
  const title = str(data.title) ?? "";
  const url = str(data.url);
  const mods = (Array.isArray(data.mods) ? data.mods.slice(0, MOST) : []).map(fields);
  if (data.profitForge === "ninja-list") {
    if (!str(data.dimension)?.startsWith("itemmods-"))
      return {
        problem: `${title || "That list"} isn't a modifier list: use the one that ends in "Mods".`,
      };
    const read = mods.flatMap((m) => {
      const name = str(m.text);
      return name ? [{ text: name, pct: num(m.pct) }] : [];
    });
    if (read.length === 0) return { problem: "No modifiers in what was copied." };
    return { usage: { title, url, characters: num(data.characters), mods: read } };
  }
  const read = mods.flatMap((m) => {
    const name = str(m.text);
    const below = num(m.below);
    const above = num(m.above);
    return name && below !== undefined && above !== undefined
      ? [{ text: name, tag: str(m.tag), below, above }]
      : [];
  });
  if (read.length === 0) return { problem: "No modifiers in what was copied." };
  return { premium: { title, url: url ?? title, mods: read } };
}
