// Builds data/catalogue.md: every crafting currency, essence, omen, bone, alloy, liquid
// emotion and catalyst with its in-game effect text and a ballpark poe.ninja price.
// Effects come from the RePoE export pinned in src/knowledge/vendor/repoe/VERSION.json
// (cached per commit); prices from poe.ninja's documented economy API.
//
//   node .claude/skills/poe2-craft-research/scripts/refresh-catalogue.mjs [--league "Name"] [--if-stale 24]
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SKILL = join(dirname(fileURLToPath(import.meta.url)), "..");
const ROOT = join(SKILL, "..", "..", "..");
const DATA = join(SKILL, "data");
const OUT = join(DATA, "catalogue.md");
const UA = "POEProfitForge craft-research (single user)";

// poe.ninja overview type → section title. Soul cores and idols are socketables, not
// affix crafting, so they stay out; of the runes only those that change crafting rules
// (KEEP below). Catalysts stay in: Omen of Catalysing Exaltation turns their quality into
// a bias on the next Exalted Orb.
const SECTIONS = [
  ["Currency", "Currency"],
  ["Essences", "Essences"],
  ["Ritual", "Omens"],
  ["Abyss", "Abyss bones (desecration)"],
  ["Verisium", "Alloys (Verisium)"],
  ["Delirium", "Liquid emotions (jewels)"],
  ["Breach", "Catalysts"],
  ["Runes", "Crafting runes"],
];

// Categories that mix crafting items with unrelated ones.
const KEEP = { Ritual: /^Omen/, Breach: /Catalyst$/, Runes: /^Astrid's Creativity$/ };

// Items whose export text is generic socketing boilerplate; effect from poe2db.
const EFFECT_OVERRIDE = {
  "Astrid's Creativity":
    "Augment rune: the item can have 1 additional Crafted modifier. Replaceable by another augment (not retrievable)",
};

const args = parseArgs(process.argv.slice(2));
if (args["if-stale"] && existsSync(OUT)) {
  const ageH = (Date.now() - statSync(OUT).mtimeMs) / 3_600_000;
  if (ageH < Number(args["if-stale"])) {
    console.log(`catalogue.md is ${ageH.toFixed(1)}h old — fresh enough, not refreshing.`);
    process.exit(0);
  }
}

mkdirSync(DATA, { recursive: true });
const effects = await loadEffects();
const league = args.league ?? (await currentLeague());
const sections = [];
let exaltPerDivine = 0;
for (const [type, title] of SECTIONS) {
  const rows = await overview(league, type);
  if (type === "Currency") {
    const ex = rows.find((r) => r.name === "Exalted Orb");
    if (ex?.divine) exaltPerDivine = 1 / ex.divine;
  }
  const kept = rows.filter((r) => KEEP[type]?.test(r.name) ?? true);
  sections.push({ title, rows: kept.sort((a, b) => b.divine - a.divine) });
}

const missing = [];
const lines = [
  "# PoE2 crafting catalogue",
  "",
  `Generated ${new Date().toISOString()} · league **${league}** · 1 divine ≈ ${Math.round(exaltPerDivine)} exalted.`,
  "Prices are poe.ninja ballparks for relative cost, not quotes. Effect text is the in-game",
  "description (RePoE); it does NOT state minimum modifier levels or which modifier an essence",
  "adds — see reference/crafting-mechanics.md for those.",
  "",
];
for (const { title, rows } of sections) {
  lines.push(`## ${title}`, "", "| Item | Price | Effect |", "|---|---|---|");
  for (const r of rows) {
    const effect = EFFECT_OVERRIDE[r.name] ?? effects[r.name];
    if (!effect) missing.push(r.name);
    lines.push(`| ${r.name} | ${price(r.divine, exaltPerDivine)} | ${effect ?? "—"} |`);
  }
  lines.push("");
}
if (missing.length) {
  lines.push(
    "## No effect text in the pinned export",
    "",
    "Newer than the pinned RePoE commit — look these up (poe2db) before relying on them:",
    "",
    missing.join(", "),
    "",
  );
}
writeFileSync(OUT, lines.join("\n"));
const count = sections.reduce((n, s) => n + s.rows.length, 0);
console.log(`Wrote ${OUT}: ${count} items, ${missing.length} without effect text.`);

function price(divine, exPerDiv) {
  if (!divine) return "—";
  if (divine >= 1) return `${divine >= 10 ? Math.round(divine) : divine.toFixed(1)} div`;
  const ex = divine * exPerDiv;
  return ex >= 1 ? `${ex >= 10 ? Math.round(ex) : ex.toFixed(1)} ex` : "<1 ex";
}

/** name → effect text, from the pinned RePoE base_items export, cached per commit. */
async function loadEffects() {
  const version = JSON.parse(
    readFileSync(join(ROOT, "src/knowledge/vendor/repoe/VERSION.json"), "utf8"),
  );
  const cache = join(DATA, `.effects-${version.commit.slice(0, 12)}.json`);
  if (existsSync(cache)) return JSON.parse(readFileSync(cache, "utf8"));
  const url = `https://raw.githubusercontent.com/${version.repo}/${version.commit}/data/base_items.json`;
  console.log(`Fetching effect text from ${url} …`);
  const items = await getJson(url);
  const out = {};
  for (const item of Object.values(items)) {
    if (item.release_state !== "released") continue;
    if (item.item_class !== "StackableCurrency" && item.item_class !== "Omen") continue;
    const text = item.properties?.description;
    if (text) out[item.name] = stripMarkup(text).replace(/\s*\n\s*/g, " ");
  }
  writeFileSync(cache, JSON.stringify(out));
  return out;
}

/** "[ItemRarity|Rare]" → "Rare", "[Quiver]" → "Quiver". */
function stripMarkup(text) {
  return text.replace(/\[([^\]|]*)\|([^\]]*)\]/g, "$2").replace(/\[([^\]]*)\]/g, "$1");
}

async function currentLeague() {
  const state = await getJson("https://poe.ninja/poe2/api/data/index-state");
  const league = state.economyLeagues.find((l) => !l.hardcore && l.name !== "Standard");
  if (!league) throw new Error("No current softcore league in poe.ninja index-state");
  return league.name;
}

/** One poe.ninja exchange overview → [{ name, divine }]. Values arrive in divines. */
async function overview(league, type) {
  const url = `https://poe.ninja/poe2/api/economy/exchange/current/overview?league=${encodeURIComponent(league)}&type=${type}`;
  const data = await getJson(url);
  const name = new Map(data.items.map((i) => [i.id, i.name]));
  return data.lines
    .map((l) => ({ name: name.get(l.id) ?? l.id, divine: l.primaryValue ?? 0 }))
    .filter((r) => r.name);
}

async function getJson(url) {
  const res = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json" } });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.json();
}

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const m = /^--(.+)$/.exec(argv[i]);
    if (m) out[m[1]] = argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[++i] : "true";
  }
  return out;
}
