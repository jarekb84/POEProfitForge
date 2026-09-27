// A group's results over grade score: how many land where (and did they pay), or what each one made.
import { type ReactNode, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Item } from "@/domain/entities";
import { currencyAbbrev, formatDivine, type Rates } from "@/domain/money";
import { useRates } from "@/features/prices/snapshot.repo";
import { MoneyText } from "@/ui/money";
import { SCORE_BUCKET } from "./analytics";
import {
  OUTCOMES,
  type Outcome,
  type ProfitPoint,
  profitByScore,
  type ScoreBin,
  scoreHistogram,
} from "./distribution";

type View = "count" | "profit";

const HEIGHT = 190;
const PAD = { top: 10, right: 10, bottom: 24, left: 44 };
const FILL: Record<Outcome, string> = {
  profit: "var(--gain)",
  unsold: "var(--chart-neutral)",
  loss: "var(--loss)",
};
const OUTCOME_LABEL: Record<Outcome, string> = {
  profit: "Sold at a profit",
  unsold: "Unsold",
  loss: "Loss or scrapped",
};
const PCT = new Intl.NumberFormat(undefined, {
  style: "percent",
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

/**
 * Items: a column per score bucket, stacked by what became of them — the
 * bell curve, and where on it the profit is. Profit: each settled result as
 * a dot, score against what it made. Same score axis in both.
 */
export function ScoreChart({ items }: { items: Item[] }) {
  const [view, setView] = useState<View>("count");
  const bins = useMemo(() => scoreHistogram(items), [items]);
  const points = useMemo(() => profitByScore(items), [items]);
  const box = useRef<HTMLDivElement>(null);
  const width = useWidth(box);
  if (bins.length === 0) return null;
  const unsettled = bins.reduce((n, b) => n + b.byOutcome.unsold, 0);

  return (
    <div className="score-chart" ref={box}>
      <div className="row row--between row--wrap" style={{ gap: 8 }}>
        <span className="score-chart__toggle" role="group" aria-label="Chart">
          {(["count", "profit"] as const).map((v) => (
            <button
              key={v}
              type="button"
              className={view === v ? "on" : ""}
              aria-pressed={view === v}
              onClick={() => setView(v)}
            >
              {v === "count" ? "Items by score" : "Profit by score"}
            </button>
          ))}
        </span>
        {view === "count" ? (
          <span className="score-chart__legend">
            {OUTCOMES.map((o) => (
              <span key={o}>
                <i style={{ background: FILL[o] }} />
                {OUTCOME_LABEL[o]}
              </span>
            ))}
          </span>
        ) : (
          unsettled > 0 && (
            <span className="subtle" title="Unsold results have no profit yet">
              {unsettled} unsold not shown
            </span>
          )
        )}
      </div>
      {width > 0 &&
        (view === "count" ? (
          <Histogram bins={bins} width={width} />
        ) : (
          <Scatter points={points} bins={bins} width={width} />
        ))}
    </div>
  );
}

function useWidth(ref: React.RefObject<HTMLElement | null>): number {
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    setW(el.clientWidth);
    return () => ro.disconnect();
  }, [ref]);
  return w;
}

/** Score axis shared by both views: bucket floors, every k-th labeled so labels never crowd. */
function scoreAxis(bins: ScoreBin[], width: number) {
  const lo = bins[0]?.floor ?? 0;
  const hi = (bins[bins.length - 1]?.floor ?? 0) + SCORE_BUCKET;
  const innerW = width - PAD.left - PAD.right;
  const x = (score: number) => PAD.left + ((score - lo) / (hi - lo)) * innerW;
  const band = innerW / bins.length;
  const every = Math.max(1, Math.ceil(36 / band));
  const ticks = bins.filter((_, i) => i % every === 0).map((b) => b.floor);
  return { x, band, ticks, lo, hi };
}

function Frame({
  width,
  label,
  ticks,
  x,
  yTicks,
  children,
  onMove,
  onLeave,
}: {
  width: number;
  label: string;
  ticks: number[];
  x: (s: number) => number;
  yTicks: Array<{ y: number; text: string }>;
  children: ReactNode;
  onMove?: (px: number, py: number) => void;
  onLeave?: () => void;
}) {
  return (
    <svg
      width={width}
      height={HEIGHT}
      role="img"
      aria-label={label}
      onMouseMove={
        onMove &&
        ((e) => {
          const r = e.currentTarget.getBoundingClientRect();
          onMove(e.clientX - r.left, e.clientY - r.top);
        })
      }
      onMouseLeave={onLeave}
    >
      <title>{label}</title>
      {yTicks.map((t) => (
        <g key={t.text}>
          <line
            x1={PAD.left}
            x2={width - PAD.right}
            y1={t.y}
            y2={t.y}
            stroke="var(--line)"
            strokeWidth={1}
          />
          <text x={PAD.left - 6} y={t.y + 3.5} textAnchor="end" className="score-chart__tick">
            {t.text}
          </text>
        </g>
      ))}
      {ticks.map((f) => (
        <text key={f} x={x(f)} y={HEIGHT - 8} textAnchor="middle" className="score-chart__tick">
          {f}
        </text>
      ))}
      {children}
    </svg>
  );
}

function Histogram({ bins, width }: { bins: ScoreBin[]; width: number }) {
  const [hover, setHover] = useState<number>();
  const total = bins.reduce((n, b) => n + b.items, 0);
  const { x, band, ticks } = scoreAxis(bins, width);
  const max = Math.max(1, ...bins.map((b) => b.items));
  const innerH = HEIGHT - PAD.top - PAD.bottom;
  const base = PAD.top + innerH;
  const perItem = innerH / max;
  const barW = Math.min(24, Math.max(4, band - 4));
  const mid = Math.round(max / 2);
  const yTicks = [...new Set([0, mid, max])].map((v) => ({ y: base - v * perItem, text: `${v}` }));
  const hovered = hover === undefined ? undefined : bins[hover];

  return (
    <div style={{ position: "relative" }}>
      <Frame
        width={width}
        label="Items by grade score"
        ticks={ticks}
        x={(f) => x(f) + band / 2}
        yTicks={yTicks}
      >
        {bins.map((b, i) => {
          const left = x(b.floor) + (band - barW) / 2;
          let top = base;
          const stack = OUTCOMES.filter((o) => b.byOutcome[o] > 0);
          return (
            <g
              key={b.floor}
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(undefined)}
              opacity={hover === undefined || hover === i ? 1 : 0.55}
            >
              <rect x={x(b.floor)} y={PAD.top} width={band} height={innerH} fill="transparent" />
              {stack.map((o, k) => {
                const h = b.byOutcome[o] * perItem;
                // 2px of surface between stacked segments; the top one gets the rounded end.
                const gap = k > 0 ? 2 : 0;
                const y = top - h;
                top = y;
                return (
                  <path
                    key={o}
                    d={column(left, y, barW, h - gap, k === stack.length - 1 ? 4 : 0)}
                    fill={FILL[o]}
                  />
                );
              })}
            </g>
          );
        })}
      </Frame>
      {hovered && hover !== undefined && (
        <div
          className="popover score-chart__tip"
          style={{ left: Math.min(width - 190, x(hovered.floor) + band) }}
        >
          <div className="label">
            Score {hovered.floor}–{hovered.floor + SCORE_BUCKET - 1}
          </div>
          <div>
            {hovered.items} item{hovered.items === 1 ? "" : "s"}
            {total > 0 && <span className="dim"> · {PCT.format(hovered.items / total)}</span>}
          </div>
          {OUTCOMES.filter((o) => hovered.byOutcome[o] > 0).map((o) => (
            <div key={o} className="score-chart__tip-row">
              <i style={{ background: FILL[o] }} />
              {hovered.byOutcome[o]} {OUTCOME_LABEL[o].toLowerCase()}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** A column from `y` down `h` px, its top corners rounded by `r`, square at the baseline. */
function column(x: number, y: number, w: number, h: number, r: number): string {
  if (h <= 0) return "";
  const rr = Math.min(r, h, w / 2);
  const bottom = y + h;
  return `M${x},${bottom} V${y + rr} a${rr},${rr} 0 0 1 ${rr},-${rr} H${x + w - rr} a${rr},${rr} 0 0 1 ${rr},${rr} V${bottom} Z`;
}

function Scatter({
  points,
  bins,
  width,
}: {
  points: ProfitPoint[];
  bins: ScoreBin[];
  width: number;
}) {
  const rates = useRates();
  const [hover, setHover] = useState<ProfitPoint>();
  const { x, ticks } = scoreAxis(bins, width);
  const innerH = HEIGHT - PAD.top - PAD.bottom;
  const hi = Math.max(0, ...points.map((p) => p.profitDivine));
  const lo = Math.min(0, ...points.map((p) => p.profitDivine));
  const pad = (hi - lo || 1) * 0.08;
  const top = hi + pad;
  const bottom = lo - (lo < 0 ? pad : 0);
  const y = (v: number) => PAD.top + ((top - v) / (top - bottom)) * innerH;
  // Zero always; an extreme only when it clears zero's label.
  const yTicks = [...new Set([0, hi, lo])]
    .filter((v) => v === 0 || Math.abs(y(v) - y(0)) >= 14)
    .map((v) => ({ y: y(v), text: money(v, rates) }));

  if (points.length === 0) {
    return <div className="dim score-chart__empty">Nothing sold or scrapped yet.</div>;
  }
  // Nearest dot within 24px: no need to land on an 8px target.
  const nearest = (px: number, py: number) => {
    let best: ProfitPoint | undefined;
    let bestD = 24 * 24;
    for (const p of points) {
      const d = (x(p.score) - px) ** 2 + (y(p.profitDivine) - py) ** 2;
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    setHover(best);
  };

  return (
    <div style={{ position: "relative" }}>
      <Frame
        width={width}
        label="Profit by grade score"
        ticks={ticks}
        x={x}
        yTicks={yTicks}
        onMove={nearest}
        onLeave={() => setHover(undefined)}
      >
        <line
          x1={PAD.left}
          x2={width - PAD.right}
          y1={y(0)}
          y2={y(0)}
          stroke="var(--line-strong)"
          strokeWidth={1}
        />
        {points.map((p) => (
          <circle
            key={p.id}
            cx={x(p.score)}
            cy={y(p.profitDivine)}
            r={hover?.id === p.id ? 5.5 : 4}
            fill={p.profitDivine > 0 ? FILL.profit : FILL.loss}
            stroke="var(--bg-2)"
            strokeWidth={2}
          />
        ))}
      </Frame>
      {hover && (
        <div
          className="popover score-chart__tip"
          style={{ left: Math.min(width - 190, x(hover.score) + 10) }}
        >
          <div className="label">{hover.name}</div>
          <div>Score {hover.score}</div>
          <MoneyText divine={hover.profitDivine} signed tone="auto" />
        </div>
      )}
    </div>
  );
}

/** "+2.1 div", "-14 c" — an axis tick, in the denomination the app would show. */
function money(divine: number, rates: Rates | undefined): string {
  const f = formatDivine(divine, rates, { signed: divine !== 0 });
  return `${f.text} ${currencyAbbrev(f.currency)}`;
}
