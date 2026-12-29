// What the user's own sales say of a build's weights as a whole: nothing yet, all is well, or changes to take in one click.
import type { Fit } from "./fit";

const pct = (n: number) => `${Math.round(n * 100)}%`;

export function FitLine({
  fit,
  paired,
  onTake,
}: {
  fit: Fit;
  /** The build has a pair: only sales with it count. */
  paired: boolean;
  onTake: (weights: Array<{ ref: string; weight: number }>) => void;
}) {
  const kind = paired ? " with the pair from Better together" : "";
  if (fit.is === "few")
    return (
      <span className="lrow__meta">
        {fit.count} sales{kind} this league. From {fit.needed}, over three batches, the app works
        out weights from them.
      </span>
    );
  if (fit.is === "fine")
    return (
      <span
        className="lrow__meta"
        title="All the weights were fitted to your sales at once. The result did no better on batches it hadn't seen, or worse on another league's."
      >
        Your {fit.count} sales{kind} back these weights: nothing to change.
      </span>
    );
  return (
    <span className="row row--wrap" style={{ gap: 10 }}>
      <span title="Two sales from the same batch, over every such pair. Each batch was scored by weights fitted without it.">
        Fitted to your {fit.count} sales{kind}, the score would pick the dearer of two{" "}
        <b>{pct(fit.then)}</b> of the time, {pct(fit.now)} now.
      </span>
      <button
        type="button"
        className="btn btn--sm btn--primary"
        title={fit.changes.map((c) => `${c.ref}: ${c.from} to ${c.to}`).join("\n")}
        onClick={() => onTake(fit.changes.map(({ ref, to }) => ({ ref, weight: to })))}
      >
        Use {fit.changes.length === 1 ? "the new weight" : `all ${fit.changes.length} new weights`}
      </button>
    </span>
  );
}
