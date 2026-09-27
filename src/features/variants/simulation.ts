/**
 * A Craft of Exile simulation export, as far as this app reads one: enough
 * to describe it on hover. The text itself is stored and copied verbatim —
 * nothing here ever rewrites it.
 */

export const CRAFT_OF_EXILE_URL = "https://www.craftofexile.com/?game=poe2";

export interface SimulationSummary {
  /** How many steps the flow has. */
  steps?: number;
  /** Rarity of the item it starts from: "magic". */
  start?: string;
  /** When Craft of Exile last saved it (ISO). */
  modifiedAt?: string;
}

/** What the export says about itself; undefined when it isn't JSON (it would not import). */
export function describeSimulation(text: string): SimulationSummary | undefined {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return undefined;
  }
  if (!json || typeof json !== "object") return undefined;
  const o = json as { steps?: unknown; startItem?: { r?: unknown }; lastModified?: unknown };
  const out: SimulationSummary = {};
  if (Array.isArray(o.steps)) out.steps = o.steps.length;
  if (typeof o.startItem?.r === "string") out.start = o.startItem.r;
  if (typeof o.lastModified === "number" && Number.isFinite(o.lastModified)) {
    out.modifiedAt = new Date(o.lastModified).toISOString();
  }
  return out;
}

/** "5 steps from a magic base, saved Sep 27" — the parts the export had. */
export function simulationLabel(s: SimulationSummary): string {
  const parts = [
    s.steps !== undefined ? `${s.steps} step${s.steps === 1 ? "" : "s"}` : "",
    s.start ? `from a ${s.start} base` : "",
  ].filter(Boolean);
  const saved = s.modifiedAt
    ? `saved ${new Date(s.modifiedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}`
    : "";
  return [parts.join(" "), saved].filter(Boolean).join(", ") || "Craft of Exile simulation";
}
