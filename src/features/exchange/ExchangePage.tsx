// The currency exchange page: the exchange tool with room for its charts, and a way back to where the user was.
import { ImportSalesButton } from "@/features/inventory/ImportSalesButton";
import { useLeague } from "@/features/settings/settings.repo";
import { Empty } from "@/ui/primitives";
import { ExchangeTool } from "./ExchangeTool";

/**
 * Always the selected league: buying happens there, whatever league the
 * lens is reading. Usually reached from somewhere mid-craft, so Back is at
 * hand (the toolbox's drawer is the way to do this without leaving).
 */
export function ExchangePage() {
  const league = useLeague();
  return (
    <div className="xtool--page">
      <div className="row row--between mb" style={{ marginBottom: 18 }}>
        <span className="row" style={{ gap: 10 }}>
          <h1 className="heading heading--xl">Currency exchange</h1>
          {league && <span className="dim">{league}</span>}
        </span>
        <span className="row">
          <ImportSalesButton />
          {window.history.length > 1 && (
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => history.back()}>
              ← Back
            </button>
          )}
        </span>
      </div>
      {league ? (
        <ExchangeTool league={league} />
      ) : (
        <Empty title="No league yet">Pick one in Settings: rates are per league.</Empty>
      )}
    </div>
  );
}
