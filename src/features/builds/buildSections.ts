/**
 * Rows under their optional builds — trade searches, variants: the craft's
 * own rows first (no heading), then each build in its order with its rows
 * in theirs. A row pointing at a build that no longer exists counts as the
 * craft's own.
 */
import type { Id } from "@/domain/common";
import type { Build } from "@/domain/craft";

export interface BuildSection<T> {
  build?: Build;
  rows: T[];
}

export function buildSections<T extends { buildId?: Id }>(
  rows: T[],
  builds: Build[] = [],
): BuildSection<T>[] {
  const known = new Set(builds.map((b) => b.id));
  const byBuild = new Map<string | undefined, T[]>();
  for (const row of rows) {
    const b = row.buildId;
    const key = b && known.has(b) ? b : undefined;
    const list = byBuild.get(key);
    if (list) list.push(row);
    else byBuild.set(key, [row]);
  }
  const loose = byBuild.get(undefined);
  return [
    ...(loose ? [{ rows: loose }] : []),
    ...builds.map((build) => ({ build, rows: byBuild.get(build.id) ?? [] })),
  ];
}
