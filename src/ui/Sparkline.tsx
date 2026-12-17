// A small trend line beside a figure: the last week, the latest point marked, each day's value on hover, the day's and week's change.
import { lastWeek, trendOf } from "./trend";

const DAY = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });

/**
 * Days oldest first; draws the last seven. The line sits in the quiet ink,
 * the latest reading in the accent. After it, the change over the last day
 * and the last week ("1d ↑2% · 7d ↓14%"; fewer days early in a league), as
 * plain text with arrows: rising is good news for some pairs and bad for
 * others, so it is not coloured. `stacked` puts the changes under the line,
 * for a narrow table cell; `month` adds the change over the last month
 * once there is more than a week of it. A single day draws nothing.
 */
export function Sparkline({
  points: all,
  format,
  width = 56,
  height = 16,
  stacked,
  month,
}: {
  points: Array<{ at: string; rate: number }>;
  format: (n: number) => string;
  width?: number;
  height?: number;
  stacked?: boolean;
  month?: boolean;
}) {
  const points = lastWeek(all);
  if (points.length < 2) return null;
  const rates = points.map((p) => p.rate);
  const trend = trendOf(all.map((p) => p.rate));
  const min = Math.min(...rates);
  const max = Math.max(...rates);
  const span = max - min || 1;
  const pad = 2.5;
  const x = (i: number) => pad + (i / (points.length - 1)) * (width - 2 * pad);
  const y = (v: number) => pad + ((max - v) / span) * (height - 2 * pad);
  const last = rates[rates.length - 1] ?? 0;
  const band = (width - 2 * pad) / (points.length - 1);
  const label = `poe.ninja, one reading a day (today's still forming): ${points
    .map((p) => `${DAY.format(new Date(p.at))} ${format(p.rate)}`)
    .join(", ")}`;
  return (
    <span className={`spark ${stacked ? "spark--stacked" : ""}`} title={label}>
      <svg width={width} height={height} role="img" aria-label={label}>
        <polyline
          className="spark__line"
          points={rates.map((v, i) => `${x(i)},${y(v)}`).join(" ")}
        />
        <circle className="spark__now" cx={x(points.length - 1)} cy={y(last)} r={2.5} />
        {points.map((p, i) => (
          <rect
            key={p.at}
            x={x(i) - band / 2}
            y={0}
            width={band}
            height={height}
            fill="transparent"
          >
            <title>{`${DAY.format(new Date(p.at))}: ${format(p.rate)}`}</title>
          </rect>
        ))}
      </svg>
      <span className="spark__delta">
        <Change label="1d" value={trend.day} />
        {trend.span >= 2 && <Change label={`${trend.span}d`} value={trend.week} />}
        {month && trend.monthSpan > 0 && (
          <Change label={`${trend.monthSpan}d`} value={trend.month} />
        )}
      </span>
    </span>
  );
}

function Change({ label, value }: { label: string; value: number | undefined }) {
  if (value === undefined) return null;
  return (
    <span>
      <span className="spark__span">{label}</span>
      {value >= 0 ? "↑" : "↓"}
      {Math.abs(Math.round(value * 100))}%
    </span>
  );
}
