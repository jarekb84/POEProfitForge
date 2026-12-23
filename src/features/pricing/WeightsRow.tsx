// A build's weights on the Builds tab: the link they come from, what each modifier is worth, the gate, the conditions, the readings so far.
import { useState } from "react";
import type { Build, BuildWeights, Gate } from "@/domain/craft";
import { TIER_COLUMNS } from "@/features/builds/searchReading";
import { LeagueLink } from "@/features/league/LeagueLink";
import { useKnowledge } from "@/knowledge/ready";
import { shortStat, statName } from "@/knowledge/trade-describe";
import { IconExternal, IconX } from "@/ui/icons";
import { ConfirmButton } from "@/ui/inputs";
import { MoneyAsPaid } from "@/ui/money";
import { relativeTime, shortDate } from "@/ui/time";
import { useGuarded, useToast } from "@/ui/toast";
import { conditionsOf } from "./conditions";
import { weightGroup } from "./score";
import { patchBuildWeights, removeBuildWeights, removeRung, setBuildWeights } from "./weights.repo";

const PROBLEMS = {
  unreadable:
    "That link doesn't carry a search the app can read. Copy the whole address of the trade page.",
  "no weights":
    "That search has no weighted sum. Export one from Solved Exile, or add one on the site.",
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
            ? "Paste a newer weighted link to replace these weights"
            : "Paste a weighted trade link — Solved Exile’s, for a character playing this build"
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
        <GateEditor
          key={weights.gate?.statId ?? "none"}
          gate={weights.gate}
          choices={mods.map((f) => f.id)}
          onChange={(gate) => patch({ gate })}
        />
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
          <span className="dim">None yet. Each check while pricing adds one.</span>
        )}
        {readings.slice(0, READINGS).map((r) => (
          <div key={r.id} className="row weights__rung">
            <span className="num">{r.score}+</span>
            {r.step > 0 && <span className="dim">+{r.step}</span>}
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
      </div>
    </div>
  );
}

/** The must-have modifier and its steps: "+1" and "+2" are priced apart. */
function GateEditor({
  gate,
  choices,
  onChange,
}: {
  gate: Gate | undefined;
  choices: string[];
  onChange: (g: Gate | undefined) => void;
}) {
  const [steps, setSteps] = useState(gate?.steps.join(", ") ?? "1");
  const commit = () => {
    const next = [...new Set((steps.match(/\d+(?:\.\d+)?/g) ?? []).map(Number))]
      .filter((n) => n > 0)
      .sort((a, b) => a - b);
    if (gate && next.length > 0 && next.join() !== gate.steps.join())
      onChange({ ...gate, steps: next });
    else setSteps(gate?.steps.join(", ") ?? "");
  };
  return (
    <div>
      <div
        className="label mb"
        title="The modifier buyers won't do without. Each step is its own market: a +1 is never priced from a +2."
      >
        Must-have
      </div>
      <span className="row" style={{ gap: 6 }}>
        <select
          className="input input--sm"
          value={gate?.statId ?? ""}
          onChange={(e) =>
            onChange(e.target.value ? { statId: e.target.value, steps: [1] } : undefined)
          }
        >
          <option value="">None</option>
          {choices.map((id) => (
            <option key={id} value={id}>
              {shortStat(statName(id))}
            </option>
          ))}
        </select>
        {gate && (
          <input
            className="input input--sm"
            style={{ width: 90 }}
            title="Its steps, lowest first: “1, 2”"
            value={steps}
            onChange={(e) => setSteps(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => e.key === "Enter" && commit()}
          />
        )}
      </span>
    </div>
  );
}
