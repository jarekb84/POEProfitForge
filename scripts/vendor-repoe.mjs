// Re-pulls the RePoE poe2 export at a pinned commit and slims it to what the
// knowledge seam needs: every prefix/suffix modifier with its family, level,
// text and spawn weights, and every released base with its tags. Run
// deliberately (`npm run vendor:repoe`), never at runtime. Bump PINNED_COMMIT
// to update; review the diff before committing.
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const PINNED_COMMIT = process.argv[2] ?? "b818b843337cae43b090b272fd98bbc0fd3a34f3";
const REPO = "repoe-fork/poe2";
const LICENSE_REPO = "repoe-fork/repoe";
const FILES = ["data/mods.json", "data/base_items.json", "version.txt"];

const outDir = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "src",
  "knowledge",
  "vendor",
  "repoe",
);
await mkdir(outDir, { recursive: true });

async function fetchText(repo, commit, file) {
  const url = `https://raw.githubusercontent.com/${repo}/${commit}/${file}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} fetching ${url}`);
  return res.text();
}

/** "[Armour|Armour]" → "Armour", "[Chaos|Chaos Damage]" → "Chaos Damage", "[Armour]" → "Armour". */
function stripMarkup(text) {
  return text.replace(/\[([^\]|]*)\|([^\]]*)\]/g, "$2").replace(/\[([^\]]*)\]/g, "$1");
}

const [modsText, basesText, version] = await Promise.all(
  FILES.map((f) => fetchText(REPO, PINNED_COMMIT, f)),
);

// Modifiers: the two affix generation types, from the item domain (what a
// currency can roll) and the desecrated domain (bones); essence-only mods
// are kept but flagged. Spawn weights keep their order — the game takes the
// first tag the base has, and a 0 there is an exclusion.
const mods = [];
for (const [id, m] of Object.entries(JSON.parse(modsText))) {
  if (m.domain !== "item" && m.domain !== "desecrated") continue;
  if (m.generation_type !== "prefix" && m.generation_type !== "suffix") continue;
  if (!m.text) continue;
  mods.push({
    id,
    group: m.groups[0] ?? m.type,
    affix: m.generation_type,
    level: m.required_level,
    text: stripMarkup(m.text),
    domain: m.domain,
    essenceOnly: m.is_essence_only === true,
    weights: m.spawn_weights.map((w) => [w.tag, w.weight]),
  });
}
mods.sort((a, b) => a.id.localeCompare(b.id));

const bases = [];
for (const b of Object.values(JSON.parse(basesText))) {
  if (b.domain !== "item" || b.release_state !== "released") continue;
  bases.push({ name: b.name, class: b.item_class, tags: b.tags });
}
bases.sort((a, b) => a.name.localeCompare(b.name));

await writeFile(join(outDir, "mods.json"), JSON.stringify(mods));
await writeFile(join(outDir, "bases.json"), JSON.stringify(bases));
await writeFile(join(outDir, "LICENSE"), await fetchText(LICENSE_REPO, "master", "LICENSE.md"));
await writeFile(
  join(outDir, "VERSION.json"),
  `${JSON.stringify(
    {
      repo: REPO,
      commit: PINNED_COMMIT,
      gameVersion: version.trim(),
      vendoredAt: new Date().toISOString(),
      files: FILES,
      counts: { mods: mods.length, bases: bases.length },
    },
    null,
    2,
  )}\n`,
);
console.log(
  `vendored ${mods.length} mods, ${bases.length} bases; pinned to ${REPO}@${PINNED_COMMIT}`,
);
