// What can roll on a base: the app's own mod-pool seam (src/knowledge/modpool.ts,
// vendored RePoE export) loaded through Vite, so the rules live in one place. Prints
// prefix/suffix/desecrated families with tier counts and the best tier's text.
//
//   node .claude/skills/poe2-craft-research/scripts/modpool.mjs --class Helmet --attr int
//        [--base "Avian Tiara"] [--ilvl 82] [--min-level 50] [--have "maximum Mana;Rarity"]
//        [--match "mana;energy shield"] [--subtypes]
//
// NO WEIGHTS: the export gives every eligible tier weight 1 (GGG does not ship PoE2
// weights). This answers "can it roll, how many tiers, how many survive a Greater/Perfect
// orb's minimum level" — take actual odds from poe2db / Craft of Exile.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "..");
const args = parseArgs(process.argv.slice(2));

const server = await createServer({
  root: ROOT,
  configFile: join(ROOT, "vite.config.ts"),
  appType: "custom",
  logLevel: "error",
  server: { middlewareMode: true, hmr: false, ws: false },
  optimizeDeps: { noDiscovery: true, include: [] },
});
try {
  const { modPool } = await server.ssrLoadModule("/src/knowledge/modpool.ts");
  await modPool.load();
  run(modPool);
} finally {
  await server.close();
}

function run(pool) {
  const itemClass = args.class;
  if (!args.base && !itemClass) {
    console.log(`Pass --class (or --base). Classes: ${pool.classes().join(", ")}`);
    return;
  }
  const subtypes = itemClass ? pool.subtypesFor(itemClass) : [];
  if (args.subtypes) {
    for (const s of subtypes)
      console.log(`${s.key || "(none)"}\t${s.label}\t${s.base}\t${s.count}`);
    return;
  }
  const base = args.base ?? pickSubtype(subtypes, args.attr ?? "")?.base;
  const families = base && pool.familiesFor(base);
  if (!families) {
    console.log(`Unknown base/flavour. Flavours of ${itemClass}:`);
    for (const s of subtypes)
      console.log(`  --attr ${s.key || '""'}  (${s.label}, e.g. ${s.base})`);
    return;
  }
  const ilvl = Number(args.ilvl ?? 100);
  const minLevel = Number(args["min-level"] ?? 0);
  const have = terms(args.have);
  const match = terms(args.match);

  console.log(
    `# ${base}${itemClass ? ` (${itemClass})` : ""} · ilvl ${ilvl}` +
      (minLevel ? ` · min modifier level ${minLevel}` : ""),
  );
  for (const [domain, affix] of [
    ["item", "prefix"],
    ["item", "suffix"],
    ["desecrated", "prefix"],
    ["desecrated", "suffix"],
  ]) {
    const rows = families
      .filter((f) => f.domain === domain && f.affix === affix)
      .map((f) => summarise(f, ilvl, minLevel))
      .filter((r) => r.tiers > 0);
    const open = rows.filter((r) => !hits(r.template, have));
    const shown = open
      .filter((r) => !match.length || hits(r.template, match))
      .sort((a, b) => b.bestLevel - a.bestLevel || a.template.localeCompare(b.template));
    console.log(
      `\n## ${domain === "item" ? "" : "desecrated "}${affix}es — ${open.length} families open` +
        (have.length ? " (after --have)" : ""),
    );
    console.log("| family | tiers | tiers ≥min | best tier (lvl) |");
    console.log("|---|---|---|---|");
    for (const r of shown) {
      const min = minLevel ? String(r.tiersMin) : "—";
      console.log(`| ${r.template} | ${r.tiers} | ${min} | ${r.best} (${r.bestLevel}) |`);
    }
  }
}

/** A family's tiers reachable at this item level, and how many clear the minimum level. */
function summarise(fam, ilvl, minLevel) {
  const reachable = fam.tiers.filter((t) => t.level <= ilvl);
  return {
    template: fam.template,
    tiers: reachable.length,
    best: reachable[0]?.text.replace(/\n/g, " / ") ?? "",
    bestLevel: reachable[0]?.level ?? 0,
    tiersMin: reachable.filter((t) => t.level >= minLevel).length,
  };
}

function pickSubtype(subtypes, key) {
  return subtypes.find((s) => s.key === key) ?? (subtypes.length === 1 ? subtypes[0] : undefined);
}

function terms(value) {
  return value
    ? value
        .split(";")
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean)
    : [];
}

function hits(template, list) {
  const t = template.toLowerCase();
  return list.some((w) => t.includes(w));
}

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const m = /^--(.+)$/.exec(argv[i]);
    if (m) out[m[1]] = argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[++i] : "true";
  }
  return out;
}
