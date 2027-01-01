// The toolbox's Reprice tab, from any page: is it time to go over the prices, when are the next rounds, and what sold since.
import { href } from "@/app/router";
import { ImportedNote, ImportSalesButton } from "@/features/inventory/ImportSales";
import { useLeague } from "@/features/settings/settings.repo";
import { clockTime, durationText } from "@/ui/time";
import { useNow } from "@/ui/useNow";
import type { Day } from "./day";
import { StartButton } from "./NextRound";
import type { Round } from "./rounds";
import { type Rounds, setDay, useDay, useRounds } from "./useRounds";

const DAY_MS = 86_400_000;

/** `page`: the inventory says what an import came to itself. */
export function RepricePane({ page }: { page: string }) {
  const rounds = useRounds(useLeague() ?? "");
  const now = useNow();
  const [first] = rounds.next;
  const onInventory = page === "inventory";
  return (
    <div className="stack" style={{ gap: 12 }}>
      {rounds.now ? (
        <Headline
          label="Reprice"
          figure="Now"
          sub={`${said(rounds.now)}, to last until ${clockTime(rounds.now.until)}`}
        >
          {!onInventory && (
            <a className="btn btn--sm btn--primary" href={href({ view: "inventory" })}>
              Go to them
            </a>
          )}
        </Headline>
      ) : (
        <Headline
          label="Next round"
          figure={first ? clockTime(first.at) : "Tomorrow"}
          sub={
            first
              ? `in ${durationText((first.at - now) / DAY_MS)}, ${said(first)}`
              : "nothing to cut"
          }
        >
          <StartButton rounds={rounds} />
        </Headline>
      )}
      <Coming rounds={rounds} now={now} />
      <div>
        <ImportSalesButton />
        {!onInventory && <ImportedNote />}
      </div>
      <DayFields />
    </div>
  );
}

const said = (r: Round) => `${r.cuts.length} price${r.cuts.length === 1 ? "" : "s"}`;

function Headline({
  label,
  figure,
  sub,
  children,
}: {
  label: string;
  figure: string;
  sub: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounds__head">
      <div>
        <div className="label">{label}</div>
        <div className="rounds__figure">{figure}</div>
        <div className="subtle">{sub}</div>
      </div>
      {children}
    </div>
  );
}

/** Every round to come, and how many there should be before bed. */
function Coming({ rounds, now }: { rounds: Rounds; now: number }) {
  const { next, bed, count, most, ask } = rounds;
  const about = (r: Round) =>
    r.at > bed ? "in the morning" : r.at === bed && bed > now ? "before bed" : "";
  return (
    <div>
      {next.length > 0 && (
        <table className="rounds__list">
          <tbody>
            {next.map((r) => (
              <tr key={r.at}>
                <td>{clockTime(r.at)}</td>
                <td>{said(r)}</td>
                <td className="dim">{about(r)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {most > 1 && (
        <div className="row mt" style={{ gap: 8 }}>
          <span
            className="subtle"
            title="How often you are up for it today. The times move to suit"
          >
            Rounds until bed
          </span>
          <span className="score-chart__toggle">
            {Array.from({ length: most }, (_, i) => i + 1).map((n) => (
              <button
                key={n}
                type="button"
                className={n === count ? "on" : ""}
                aria-pressed={n === count}
                onClick={() => ask(n)}
              >
                {n}
              </button>
            ))}
          </span>
        </div>
      )}
    </div>
  );
}

const asField = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

/** When the day ends and begins: nothing is planned in between. */
function DayFields() {
  const day = useDay();
  const field = (key: keyof Day, title: string) => (
    <input
      type="time"
      className="input input--sm"
      title={title}
      value={asField(day[key])}
      onChange={(e) => {
        const [h, m] = e.target.value.split(":").map(Number);
        if (h !== undefined && m !== undefined && Number.isFinite(h + m))
          void setDay({ ...day, [key]: h * 60 + m });
      }}
    />
  );
  return (
    <div className="row row--wrap subtle" style={{ gap: 6 }}>
      Last one at{" "}
      {field("bed", "The round before bed: it also takes what would come due overnight")}
      first at {field("up", "The morning's first round")}
    </div>
  );
}
