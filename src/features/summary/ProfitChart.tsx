// Profit as columns from a zero line: the summary's groups, or a rate over time with its trend drawn through.
import { type ReactNode, useState } from "react";
import { MoneyText } from "@/ui/money";

export interface ChartBar {
  key: string;
  label: string;
  /** Axis text under the bar; defaults to a shortened `label`. */
  tick?: string;
  /** Absent: nothing to show there, a gap in time. */
  value: number | undefined;
  /** A line through the columns, where it has a value: the same figure over a longer stretch. */
  trend?: number;
  /** Drawn fainter: an estimate that will still move. */
  soft?: boolean;
  /** More for the tooltip. */
  note?: ReactNode;
}

/**
 * Profit per group as columns from a shared zero line. Gains and losses use
 * the app's semantic colours (status, not categorical), so no legend is
 * needed; the list below the chart is its table view. Every column is
 * labeled with its figure (the currency as its orb; whole from 10 up, the
 * tooltip has the rest) while there's room for a label per column; past that, only the extremes, and the tooltip carries
 * the rest.
 */
export function ProfitChart({ bars, height = 172 }: { bars: ChartBar[]; height?: number }) {
  const [hover, setHover] = useState<number>();
  if (bars.length === 0) return null;

  const width = Math.max(320, Math.min(1100, bars.length * LABEL_BAND));
  const pad = { top: 22, bottom: 38, left: 8, right: 8 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const values = bars.flatMap((b) => [b.value ?? 0, b.trend ?? 0]);
  const max = Math.max(0, ...values);
  const min = Math.min(0, ...values);
  const span = max - min || 1;
  const zeroY = pad.top + (max / span) * innerH;
  const band = innerW / bars.length;
  const barW = Math.min(24, Math.max(6, band - 6));
  const y = (v: number) => pad.top + ((max - v) / span) * innerH;

  const iMax = bars.reduce(
    (best, b, i) => ((b.value ?? -Infinity) > (bars[best]?.value ?? -Infinity) ? i : best),
    0,
  );
  const iMin = bars.reduce(
    (best, b, i) => ((b.value ?? Infinity) < (bars[best]?.value ?? Infinity) ? i : best),
    0,
  );
  const labelAll = band >= LABEL_BAND - 4;
  const labeled = (i: number) => labelAll || i === iMax || i === iMin || i === hover;
  const r = 4;

  const middle = (i: number) => pad.left + band * i + band / 2;
  const trend = bars.flatMap((b, i) =>
    b.trend === undefined ? [] : [`${middle(i).toFixed(1)},${y(b.trend).toFixed(1)}`],
  );
  const hovered = hover === undefined ? undefined : bars[hover];

  return (
    <div
      className="profit-chart"
      // Short of room, the newest (or best) end shows first.
      ref={(el) => {
        if (el && el.dataset.at !== String(width)) {
          el.dataset.at = String(width);
          el.scrollLeft = el.scrollWidth;
        }
      }}
    >
      <svg width={width} height={height} role="img" aria-label="Profit per group">
        <title>Profit per group</title>
        <line
          x1={pad.left}
          x2={width - pad.right}
          y1={zeroY}
          y2={zeroY}
          stroke="var(--line-strong)"
          strokeWidth={1}
        />
        {bars.map((b, i) => {
          const x = pad.left + band * i + (band - barW) / 2;
          const value = b.value ?? 0;
          const top = Math.min(y(value), zeroY);
          const h = Math.max(1, Math.abs(y(value) - zeroY));
          const gain = value >= 0;
          const shown = (hover === undefined || hover === i ? 1 : 0.55) * (b.soft ? 0.5 : 1);
          const fill = gain ? "var(--gain)" : "var(--loss)";
          // Rounded at the data end, square at the baseline.
          const path = gain
            ? `M${x},${zeroY} V${top + r} a${r},${r} 0 0 1 ${r},-${r} H${x + barW - r} a${r},${r} 0 0 1 ${r},${r} V${zeroY} Z`
            : `M${x},${zeroY} V${zeroY + h - r} a${r},${r} 0 0 0 ${r},${r} H${x + barW - r} a${r},${r} 0 0 0 ${r},-${r} V${zeroY} Z`;
          return (
            <g
              key={b.key}
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(undefined)}
            >
              <rect
                x={pad.left + band * i}
                y={pad.top}
                width={band}
                height={innerH}
                fill="transparent"
              />
              {b.value !== undefined &&
                (h > r ? (
                  <path d={path} fill={fill} opacity={shown} />
                ) : (
                  <rect x={x} y={top} width={barW} height={h} fill={fill} opacity={shown} />
                ))}
              <text
                x={x + barW / 2}
                y={height - 8}
                textAnchor="middle"
                fontSize={10}
                fill="var(--text-dim)"
              >
                {b.tick ?? shortLabel(b.label)}
              </text>
            </g>
          );
        })}
        {trend.length > 1 && (
          <polyline
            points={trend.join(" ")}
            fill="none"
            stroke="var(--gold-bright)"
            strokeWidth={2}
            strokeLinejoin="round"
            pointerEvents="none"
          />
        )}
      </svg>
      {bars.map((b, i) => {
        if (!labeled(i) || b.value === undefined) return null;
        const gain = b.value >= 0;
        const h = Math.max(1, Math.abs(y(b.value) - zeroY));
        return (
          <div
            key={b.key}
            className="profit-chart__label"
            style={{
              left: middle(i),
              top: gain ? Math.min(y(b.value), zeroY) - 3 : zeroY + h + 3,
              transform: `translate(-50%, ${gain ? "-100%" : "0"})`,
            }}
          >
            <MoneyText
              divine={b.value}
              signed
              tone="none"
              size="sm"
              maxDecimals={Math.abs(b.value) >= 10 ? 0 : 1}
            />
          </div>
        );
      })}
      {hover !== undefined && hovered && (
        <div
          className="popover"
          style={{
            top: 0,
            left: Math.min(width - 200, pad.left + band * hover),
            pointerEvents: "none",
            minWidth: 0,
          }}
        >
          <div className="label">{hovered.label}</div>
          {hovered.value === undefined ? (
            <span className="dim">nothing to go by</span>
          ) : (
            <MoneyText divine={hovered.value} signed tone="auto" />
          )}
          {hovered.note}
        </div>
      )}
    </div>
  );
}

/** Room a column needs for its own label: "+13.8" and an orb. */
const LABEL_BAND = 50;

function shortLabel(label: string): string {
  const m = /^Batch #(\d+)/.exec(label);
  if (m) return `#${m[1]}`;
  const w = /^(\d{4})-W(\d+)$/.exec(label);
  if (w) return `W${w[2]}`;
  return label.length > 8 ? `${label.slice(0, 7)}…` : label;
}
