// A small trend line beside a figure: one series, the latest point marked, each day's value on hover.

const DAY = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });

/**
 * Days oldest first. The line sits in the quiet ink, the latest reading in
 * the accent, and the change over the span follows as plain text with an
 * arrow (rising is good news for some pairs and bad for others, so it is not
 * coloured). A single day draws nothing.
 */
export function Sparkline({
  points,
  format,
  width = 64,
  height = 18,
}: {
  points: Array<{ at: string; rate: number }>;
  format: (n: number) => string;
  width?: number;
  height?: number;
}) {
  if (points.length < 2) return null;
  const rates = points.map((p) => p.rate);
  const min = Math.min(...rates);
  const max = Math.max(...rates);
  const span = max - min || 1;
  const pad = 2.5;
  const x = (i: number) => pad + (i / (points.length - 1)) * (width - 2 * pad);
  const y = (v: number) => pad + ((max - v) / span) * (height - 2 * pad);
  const first = rates[0] ?? 0;
  const last = rates[rates.length - 1] ?? 0;
  const change = first > 0 ? last / first - 1 : 0;
  const band = (width - 2 * pad) / (points.length - 1);
  const label = `${DAY.format(new Date(points[0]?.at ?? ""))} to today: ${format(first)} → ${format(last)}`;
  return (
    <span className="spark" title={label}>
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
        {change >= 0 ? "↑" : "↓"}
        {Math.abs(Math.round(change * 100))}%
      </span>
    </span>
  );
}
