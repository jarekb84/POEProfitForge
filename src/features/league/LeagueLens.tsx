import { useEffect, useMemo, useRef, useState } from "react";
import { useAllBatches } from "@/features/batches/batch.repo";
import { IconCheck } from "@/ui/icons";
import { Pill } from "@/ui/primitives";
import { groupLeagues, leagueVersion } from "./catalogue";
import { ALL_LEAGUES, leaguesByRecency, shortLeagueName } from "./league";
import { setLens, useLeagueView } from "./lens";

/**
 * The one control for looking at another league. Lives in the icon rail;
 * rests as the selected league's short name. The popover lists the selected
 * league, "All leagues", then every other league that has batches, grouped
 * by game version — nothing else.
 * Choosing changes the lens, never the setting.
 */
export function LeagueLensControl() {
  const view = useLeagueView();
  const batches = useAllBatches();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const b of batches ?? []) m.set(b.league, (m.get(b.league) ?? 0) + 1);
    return m;
  }, [batches]);
  const others = useMemo(
    () => groupLeagues(leaguesByRecency(batches ?? []).filter((l) => l !== view.selected)),
    [batches, view.selected],
  );

  const choose = (value: string | undefined) => {
    setLens(value);
    setOpen(false);
  };

  const label = view.all ? "All leagues" : (view.viewing ?? "no league");
  const short = view.all ? "All" : view.viewing ? shortLeagueName(view.viewing) : "?";
  const title = view.differs
    ? `Viewing ${label} — new batches and prices still go to ${view.selected ?? "the selected league"}. Click to change what you are looking at.`
    : `League: ${label}. Click to look at another league.`;

  return (
    <div className="rail__lens" ref={ref}>
      <button
        type="button"
        className={`lens ${view.differs ? "lens--differs" : ""} ${open ? "lens--open" : ""}`}
        onClick={() => setOpen((o) => !o)}
        title={title}
        aria-label={title}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <span className="lens__pill">{short}</span>
        {view.differs && <span className="lens__caption">viewing</span>}
      </button>
      {open && (
        <div className="popover lens__menu" role="menu">
          <LensItem
            active={!view.differs}
            label={view.selected ?? "No league selected"}
            hint={
              view.selected
                ? withVersion(view.selected, countText(counts.get(view.selected) ?? 0))
                : "pick one in Settings"
            }
            onClick={() => choose(undefined)}
          />
          <LensItem
            active={view.all}
            label="All leagues"
            hint="grouped, never totalled"
            onClick={() => choose(ALL_LEAGUES)}
          />
          {others.map((g) => (
            <div key={g.label} role="group" aria-label={g.label}>
              <div className="lens__divider" />
              <div className="lens__group">{g.label}</div>
              {g.leagues.map((l) => (
                <LensItem
                  key={l}
                  active={view.viewing === l}
                  label={l}
                  hint={countText(counts.get(l) ?? 0)}
                  onClick={() => choose(l)}
                />
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** "0.5.5 · 3 batches" when the league's game version is known. */
function withVersion(league: string, hint: string): string {
  const v = leagueVersion(league);
  return v ? `${v} · ${hint}` : hint;
}

function countText(n: number): string {
  return n === 0 ? "no batches" : `${n} batch${n === 1 ? "" : "es"}`;
}

function LensItem({
  active,
  label,
  hint,
  onClick,
}: {
  active: boolean;
  label: string;
  hint: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="menuitemradio"
      aria-checked={active}
      className={`popover__item lens__item ${active ? "popover__item--active" : ""}`}
      onClick={onClick}
    >
      <span className="lens__check">{active && <IconCheck />}</span>
      <span className="grow">{label}</span>
      <span className="dim" style={{ fontSize: 11 }}>
        {hint}
      </span>
    </button>
  );
}

/**
 * "showing Runes of Aldur" beside every page title while the lens is off the
 * selected league, so history can never be mistaken for now. Renders nothing
 * in the everyday state.
 */
export function LensBadge() {
  const view = useLeagueView();
  if (!view.differs) return null;
  const what = view.all ? "all leagues" : view.viewing;
  return (
    <Pill
      tone="warn"
      title={`Looking at ${what}. New batches and prices still go to ${view.selected ?? "the selected league"}. Click to go back.`}
    >
      <button type="button" className="lens__badge" onClick={() => setLens(undefined)}>
        showing {what}
      </button>
    </Pill>
  );
}

/**
 * The "New batch" control while the lens is elsewhere: batches can only be
 * started in the selected league, so the button says so and switches back.
 */
export function SwitchBackButton({ className = "btn btn--sm" }: { className?: string }) {
  const view = useLeagueView();
  return (
    <button
      type="button"
      className={`${className} warn`}
      onClick={() => setLens(undefined)}
      title="Batches are started in the selected league; this switches the view back"
    >
      Switch to {view.selected ?? "the selected league"} to start a batch
    </button>
  );
}
