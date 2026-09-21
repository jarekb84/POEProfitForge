// Fails when a source file is longer than an agent can usefully read in one go.
// Counts physical lines — what a reader actually pays for — because Biome's
// noExcessiveLinesPerFile skips most JSX lines and undercounts components by half.
// Run via `npm run lint:length` (part of `npm run lint` and the pre-commit hook).
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

// ~4–5k tokens of TypeScript: one Read call, most of it relevant to the change at hand.
// Above this, split by concern (a stage, a row, a hook), not by line count.
const MAX_LINES = 400;

const EXTENSIONS = /\.(ts|tsx|js|mjs|cjs|css)$/;
const EXCLUDED = [/^src\/knowledge\/vendor\//];

function trackedFiles() {
  return execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "-z"], {
    encoding: "utf8",
  })
    .split("\0")
    .filter((f) => f && EXTENSIONS.test(f) && !EXCLUDED.some((re) => re.test(f)));
}

function lineCount(path) {
  const text = readFileSync(path, "utf8");
  if (text.length === 0) return 0;
  let n = 1;
  for (let i = 0; i < text.length; i++) if (text.charCodeAt(i) === 10) n++;
  return text.endsWith("\n") ? n - 1 : n;
}

const files = process.argv.length > 2 ? process.argv.slice(2) : trackedFiles();
const over = files
  .map((f) => ({ f, n: lineCount(f) }))
  .filter(({ n }) => n > MAX_LINES)
  .sort((a, b) => b.n - a.n);

if (over.length === 0) {
  console.log(`check-file-length: ${files.length} files, none over ${MAX_LINES} lines.`);
} else {
  console.error(`check-file-length: ${over.length} file(s) over ${MAX_LINES} lines:\n`);
  for (const { f, n } of over) console.error(`  ${String(n).padStart(5)}  ${f}`);
  console.error(
    `\nSplit by concern into sibling modules (see AGENTS.md, "Files an agent can read whole").`,
  );
  process.exit(1);
}
