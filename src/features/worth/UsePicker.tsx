// Attacks, spells, minions: who a modifier helps (any of them), or who a build is (one, or none said).
import { USES, type Use } from "@/domain/worth";

const LETTER: Record<Use, string> = { attack: "A", spell: "S", minion: "M" };
const NAME: Record<Use, string> = { attack: "attacks", spell: "spells", minion: "minions" };

export function UsePicker({
  uses,
  onChange,
}: {
  uses: readonly Use[];
  onChange: (uses: Use[]) => void;
}) {
  return (
    <span className="class-picker use-picker">
      {USES.map((u) => {
        const on = uses.includes(u);
        return (
          <button
            key={u}
            type="button"
            className="class-picker__cell"
            aria-pressed={on}
            title={`${on ? "Helps" : "No use to"} ${NAME[u]}. Click to change, for every craft.`}
            onClick={() => onChange(on ? uses.filter((x) => x !== u) : [...uses, u])}
          >
            {LETTER[u]}
          </button>
        );
      })}
    </span>
  );
}

export function FocusPicker({
  focus,
  onChange,
}: {
  focus: Use | undefined;
  onChange: (focus: Use | undefined) => void;
}) {
  return (
    <span className="row" style={{ gap: 2 }}>
      {USES.map((u) => (
        <button
          key={u}
          type="button"
          className={`btn btn--sm ${focus === u ? "" : "btn--ghost"}`}
          aria-pressed={focus === u}
          title={`This build uses ${NAME[u]}: modifiers that don't help them are set aside`}
          onClick={() => onChange(focus === u ? undefined : u)}
        >
          {NAME[u]}
        </button>
      ))}
    </span>
  );
}
