// Importing the trade site's sales from anywhere: the button, and what the last import came to in a few words.
import { href } from "@/app/router";
import { atAsking } from "@/features/repricing/slide";
import { summarize } from "@/features/summary/profit";
import { IconX } from "@/ui/icons";
import { MoneyText } from "@/ui/money";
import { useSalesImport } from "./useSalesImport";

export function ImportSalesButton({ className = "" }: { className?: string }) {
  const { fromClipboard } = useSalesImport();
  return (
    <button
      type="button"
      className={`btn btn--sm ${className}`}
      title="Records the sales the trade site lists, at their exact times, and corrects the times of those already here. Copy them on its Merchant History with the Profit Forge button (Settings, Scripts), then click here or press Ctrl+V."
      onClick={fromClipboard}
    >
      Import sales
    </button>
  );
}

/** For the toolbox: the inventory has it all, with the questions. */
export function ImportedNote() {
  const { current } = useSalesImport();
  if (!current) return null;
  const { recorded, checks, done, undo, close } = current;
  const { profit } = summarize(recorded, atAsking);
  return (
    <div className="inset imported">
      <span>
        <strong className={recorded.length > 0 ? "gain" : undefined}>
          {recorded.length} sale{recorded.length === 1 ? "" : "s"} recorded
        </strong>
        {recorded.length > 0 && (
          <>
            , <MoneyText divine={profit} signed tone="auto" />
          </>
        )}
        {checks.length > 0 && (
          <>
            {" · "}
            <a href={href({ view: "inventory" })}>{checks.length} to check</a>
          </>
        )}
      </span>
      <span className="row" style={{ gap: 4 }}>
        {done.length > 0 && (
          <button type="button" className="btn btn--ghost btn--sm" onClick={undo}>
            Undo
          </button>
        )}
        <button
          type="button"
          className="btn btn--ghost btn--sm btn--icon"
          title="Close"
          onClick={close}
        >
          <IconX />
        </button>
      </span>
    </div>
  );
}
