// The round in hand or the next one, in a line over the shelf: when, how many prices, and a way to do it now.
import { clockTime } from "@/ui/time";
import { useToast } from "@/ui/toast";
import type { Rounds } from "./useRounds";

const prices = (n: number) => `${n} price${n === 1 ? "" : "s"}`;

export function NextRound({ rounds }: { rounds: Rounds }) {
  const { now, next, started } = rounds;
  const [first, ...later] = next;
  return (
    <div className="round">
      {now ? (
        <span title="Each price is the one for the middle of the wait until then, so what comes due soon is in too">
          <strong>Reprice now</strong>{" "}
          <span className="subtle">
            {prices(now.cuts.length)}, to last until {clockTime(now.until)}
          </span>
        </span>
      ) : first ? (
        <span title={later.map((r) => `${clockTime(r.at)}: ${prices(r.cuts.length)}`).join("\n")}>
          <span className="subtle">Next round</span> <strong>{clockTime(first.at)}</strong>{" "}
          <span className="subtle">{prices(first.cuts.length)}</span>
        </span>
      ) : (
        <span className="subtle">Nothing to cut until tomorrow</span>
      )}
      {now ? started && <EndButton onEnd={rounds.end} /> : <StartButton rounds={rounds} />}
    </div>
  );
}

function EndButton({ onEnd }: { onEnd: () => void }) {
  return (
    <button
      type="button"
      className="btn btn--ghost btn--sm"
      title="Leave the rest for the next round"
      onClick={onEnd}
    >
      Leave the rest
    </button>
  );
}

/** A round out of turn: whatever is nearer to now than to the next one. */
export function StartButton({ rounds }: { rounds: Rounds }) {
  const toast = useToast();
  return (
    <button
      type="button"
      className="btn btn--sm"
      title="A round right now: everything due sooner than halfway to the next one"
      onClick={() => {
        if (rounds.start() === 0)
          toast.notify("Nothing to cut yet: every price is where it should be.");
      }}
    >
      Reprice now
    </button>
  );
}
