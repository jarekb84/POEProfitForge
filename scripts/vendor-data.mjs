// Re-pulls the vendored Exiled Exchange 2 data files, each at its pinned commit.
// Run deliberately (`npm run vendor:data`), never at runtime. Bump a
// file's commit to update it; review the diff before committing.
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const REPO = "Kvan7/Exiled-Exchange-2";
// Each file has its own pin: the modifier list follows game patches, while a newer item list
// also moves league materials (see league-materials.ts) and is taken on its own.
const FILES = {
  "renderer/public/data/en/stats.ndjson": "153d8ecf23a97d9e053d5af62962456b66f603e9",
  "renderer/public/data/en/items.ndjson": "cca30662bf31eaf38bd711e2ec1a6b899a06c40e",
  LICENSE: "cca30662bf31eaf38bd711e2ec1a6b899a06c40e",
};

const outDir = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "src",
  "knowledge",
  "vendor",
  "ee2",
);
await mkdir(outDir, { recursive: true });

for (const [file, commit] of Object.entries(FILES)) {
  const url = `https://raw.githubusercontent.com/${REPO}/${commit}/${file}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} fetching ${url}`);
  const name = file.split("/").pop();
  await writeFile(join(outDir, name), await res.text());
  console.log(`vendored ${name}`);
}

await writeFile(
  join(outDir, "VERSION.json"),
  `${JSON.stringify({ repo: REPO, vendoredAt: new Date().toISOString(), files: FILES }, null, 2)}\n`,
);
