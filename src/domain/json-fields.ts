// Reading JSON that came off the clipboard: every field is checked, a wrong one is as good as missing.

export type Fields = Record<string, unknown>;

export const fields = (v: unknown): Fields => (v && typeof v === "object" ? (v as Fields) : {});
export const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
export const str = (v: unknown): string | undefined => (typeof v === "string" && v ? v : undefined);
export const num = (v: unknown): number | undefined =>
  typeof v === "number" && Number.isFinite(v) ? v : undefined;
