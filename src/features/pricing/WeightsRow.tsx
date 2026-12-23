// A build's weights on the Builds tab: the link they come from, what each modifier is worth, the conditions, the readings so far.
import { useState } from "react";
import type { Build, BuildWeights } from "@/domain/craft";
import { TIER_COLUMNS } from "@/features/builds/searchReading";
import { LeagueLink } from "@/features/league/LeagueLink";
import { useKnowledge } from "@/knowledge/ready";
import { statName } from "@/knowledge/trade-describe";
import { IconExternal, IconX } from "@/ui/icons";
import { ConfirmButton } from "@/ui/inputs";
import { MoneyAsPaid } from "@/ui/money";
import { relativeTime, shortDate } from "@/ui/time";
import { useGuarded, useToast } from "@/ui/toast";
import { conditionsOf } from "./conditions";
import pageScript from "./page-script.js?raw";
import { weightGroup } from "./score";
import { patchBuildWeights, removeBuildWeights, removeRung, setBuildWeights } from "./weights.repo";

const PROBLEMS = {
  unreadable:
    "That link doesn't carry a search the app can read. Copy the whole address of the trade page.",
  "no weights":
    "That search has no weighted sum: add one on the trade site (Weighted Sum), or use a tool that exports it.",
};

/** Heaviest modifiers shown before "all". */
const TOP = 8;
/** Newest readings shown. */
const READINGS = 8;

export function WeightsRow({ craftId, build }: { craftId: string; build: Build }) {
  const ready = useKnowledge();
  const { weights } = build;
  return (
    <tr>
      <td colSpan={TIER_COLUMNS}>
        <div className="inset stack weights">
          <LinkInput craftId={craftId} build={build} />
          {weights && ready && <Weights craftId={craftId} build={build} weights={weights} />}
        </div>
      </td>
    </tr>
  );
}

/** Paste a weighted link: taken at once, no Enter needed. */
function LinkInput({ craftId, build }: { craftId: string; build: Build }) {
  const toast = useToast();
  const guarded = useGuarded();
  const [text, setText] = useState("");
  const take = (link: string) =>
    guarded(async () => {
      if (!link.trim()) return;
      const problem = await setBuildWeights(craftId, build.id, link);
      if (problem) return toast.error(PROBLEMS[problem]);
      setText("");
      toast.notify(`Weights for ${build.name} taken from the link.`);
    });
  return (
    <span className="row" style={{ gap: 8 }}>
      <input
        className="input input--sm grow"
        placeholder={
          build.weights
            ? "Paste a newer weighted search to replace these weights"
            : "Paste a trade search that has a weighted sum — how much each modifier is worth to this build"
        }
        value={text}
        // biome-ignore lint/a11y/noAutofocus: opened to paste a link when there is none yet
        autoFocus={!build.weights}
        onChange={(e) => setText(e.target.value)}
        onPaste={(e) => {
          const link = e.clipboardData.getData("text/plain");
          if (!/^\s*https?:\/\//.test(link)) return;
          e.preventDefault();
          void take(link);
        }}
        onKeyDown={(e) => e.key === "Enter" && void take(text)}
      />
      {build.weights && (
        <>
          <LeagueLink url={build.weights.url} className="btn btn--sm" title="The link as pasted">
            <IconExternal /> Open
          </LeagueLink>
          <span className="lrow__meta">added {shortDate(build.weights.at)}</span>
          <ConfirmButton
            className="btn btn--ghost btn--sm btn--icon btn--danger"
            title="Remove these weights; the readings taken with them stay"
            confirmText="Remove?"
            onConfirm={() => removeBuildWeights(craftId, build.id)}
          >
            <IconX />
          </ConfirmButton>
        </>
      )}
    </span>
  );
}

function Weights({
  craftId,
  build,
  weights,
}: {
  craftId: string;
  build: Build;
  weights: BuildWeights;
}) {
  const [all, setAll] = useState(false);
  const mods = [...(weightGroup(weights.query)?.filters ?? [])].sort(
    (a, b) => (b.value?.weight ?? 0) - (a.value?.weight ?? 0),
  );
  const conditions = conditionsOf(weights);
  const readings = (build.ladder ?? []).filter((r) => r.weightsId === weights.id).reverse();
  const patch = (p: Parameters<typeof patchBuildWeights>[2]) =>
    void patchBuildWeights(craftId, build.id, p);
  return (
    <div className="weights__cols">
      <div>
        <div className="label mb" title="Points for each 1 of the modifier's value">
          Weights
        </div>
        {(all ? mods : mods.slice(0, TOP)).map((f) => (
          <div key={f.id} className="weights__mod" title={f.id}>
            <span className="num">{f.value?.weight ?? 0}</span> {statName(f.id)}
          </div>
        ))}
        {mods.length > TOP && (
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => setAll((a) => !a)}
          >
            {all ? "Show fewer" : `All ${mods.length}`}
          </button>
        )}
      </div>
      <div className="stack">
        {conditions.length > 0 && (
          <div>
            <div
              className="label mb"
              title="What else the link asks for. A character's own needs start off: buyers don't share them."
            >
              Also ask for
            </div>
            <span className="row row--wrap" style={{ gap: 6 }}>
              {conditions.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  className={`btn btn--sm ${c.on ? "" : "btn--ghost weights__off"}`}
                  aria-pressed={c.on}
                  onClick={() => patch({ conditions: { ...weights.conditions, [c.key]: !c.on } })}
                >
                  {c.label}
                </button>
              ))}
            </span>
          </div>
        )}
      </div>
      <div>
        <div className="label mb" title="What the market asked for a score or better, newest first">
          Price readings
        </div>
        {readings.length === 0 && (
          <div className="dim">None yet. Each check while pricing adds one.</div>
        )}
        {readings.slice(0, READINGS).map((r) => (
          <div key={r.id} className="row weights__rung">
            <span className="num">{r.score}+</span>
            <MoneyAsPaid money={r.price} />
            <span className="lrow__meta">{relativeTime(r.at)}</span>
            <button
              type="button"
              className="btn btn--ghost btn--sm btn--icon"
              title="Take this reading back"
              onClick={() => removeRung(craftId, build.id, r.id)}
            >
              <IconX />
            </button>
          </div>
        ))}
        <CopyScript />
      </div>
    </div>
  );
}

/** The script that copies a results page as data; the user runs it, on their own page. */
function CopyScript() {
  const toast = useToast();
  return (
    <button
      type="button"
      className="btn btn--sm weights__script"
      title={
        "Copies the listings already loaded on a trade page: score, price, age, modifiers. It reads the page and nothing else.\n" +
        "Once: on the trade page press F12, then Sources, Snippets, New snippet, paste, save.\n" +
        "Each check: Ctrl+Enter on the snippet, then paste the result while an item is open here."
      }
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(pageScript);
          toast.notify(
            "Page script copied. On the trade page: F12, Sources, Snippets, New snippet.",
          );
        } catch {
          toast.error("Couldn't copy the script: the browser refused the clipboard.");
        }
      }}
    >
      Copy page script
    </button>
  );
}
