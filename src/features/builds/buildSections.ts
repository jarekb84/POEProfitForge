/**
 * Trade searches under their optional builds: the craft's own searches first
 * (no heading), then each build in its order with its searches in theirs. A
 * search pointing at a build that no longer exists counts as the craft's own.
 */
import type { Build, OutcomeTier } from "@/domain/entities";

export interface BuildSection<T> {
  build?: Build;
  rows: T[];
}

export function buildSections<T>(
  rows: T[],
  tierOf: (row: T) => OutcomeTier,
  builds: Build[] = [],
): BuildSection<T>[] {
  const known = new Set(builds.map((b) => b.id));
  const byBuild = new Map<string | undefined, T[]>();
  for (const row of rows) {
    const b = tierOf(row).buildId;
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
