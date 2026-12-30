// Which build the weights beside the modifiers are for, over their columns: one cell each, a click to change. Only when there are several.
import type { BuildGuide } from "../usePriceGuide";

export function BuildStrip({
  builds,
  shown,
  onShow,
}: {
  builds: readonly BuildGuide[];
  shown: BuildGuide | undefined;
  onShow: (buildId: string) => void;
}) {
  if (builds.length < 2) return null;
  return (
    <div className="build-strip">
      {builds.map(({ build, score }) => (
        <button
          key={build.id}
          type="button"
          className="build-strip__build"
          aria-pressed={build.id === shown?.build.id}
          title="The weights below and the check are for the lit build. A score is by that build's own weights: compare items by it, not builds."
          onClick={() => onShow(build.id)}
        >
          {build.name}
          <span className="build-strip__score">
            scores <b className="num">{score}</b>
          </span>
        </button>
      ))}
    </div>
  );
}
