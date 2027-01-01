// The shelf's tabs, one per kind of item, drawn as a folder's: the open one and the shelf under it share an outline.
import type { ReactNode } from "react";

export interface Kind {
  name: string;
  /** Cuts due among its items. */
  due: number;
  items: number;
}

/** `actions`: what can be done to the whole open kind, at the far end of its tabs. */
export function KindTabs({
  kinds,
  open,
  onOpen,
  actions,
}: {
  kinds: Kind[];
  open: string;
  onOpen: (name: string) => void;
  actions: ReactNode;
}) {
  return (
    <div className="kinds">
      {kinds.map((k) => (
        <button
          key={k.name}
          type="button"
          className={`kinds__tab ${k.name === open ? "kinds__tab--open" : ""}`}
          aria-pressed={k.name === open}
          title={
            k.due > 0 ? `${k.due} of ${k.items} to reprice` : `Nothing to reprice of ${k.items}`
          }
          onClick={() => onOpen(k.name)}
        >
          {k.name}{" "}
          {k.due > 0 && (
            <>
              <b>{k.due}</b> of{" "}
            </>
          )}
          {k.items}
        </button>
      ))}
      <span className="kinds__actions">{actions}</span>
    </div>
  );
}
