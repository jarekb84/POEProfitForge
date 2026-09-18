// Re-pulls the vendored Exiled Exchange 2 data files at a pinned commit.
// Run deliberately (`npm run vendor:data`), never at runtime. Bump PINNED_COMMIT
// to update; review the diff before committing.
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const PINNED_COMMIT = process.argv[2] ?? "cca30662bf31eaf38bd711e2ec1a6b899a06c40e";
const REPO = "Kvan7/Exiled-Exchange-2";
const FILES = [
  "renderer/public/data/en/stats.ndjson",
  "renderer/public/data/en/items.ndjson",
  "LICENSE",
];

const outDir = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "src",
  "knowledge",
  "vendor",
  "ee2",
);
await mkdir(outDir, { recursive: true });

for (const file of FILES) {
  const url = `https://raw.githubusercontent.com/${REPO}/${PINNED_COMMIT}/${file}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} fetching ${url}`);
  const name = file.split("/").pop();
  await writeFile(join(outDir, name), await res.text());
  console.log(`vendored ${name}`);
}

await writeFile(
  join(outDir, "VERSION.json"),
  `${JSON.stringify({ repo: REPO, commit: PINNED_COMMIT, vendoredAt: new Date().toISOString(), files: FILES }, null, 2)}\n`,
);
console.log(`pinned to ${REPO}@${PINNED_COMMIT}`);
