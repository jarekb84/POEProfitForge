// Listings as dots: score across, price up (each step a multiple); an item's own score and ask as lines, own sales in green.
import { useRef, useState } from "react";
import { MoneyText } from "@/ui/money";
import { durationText } from "@/ui/time";
import { useWidth } from "@/ui/useWidth";
import type { Offer } from "./offers";

const HEIGHT = 210;
const PAD = { top: 16, right: 12, bottom: 24, left: 40 };
const PRICE_TICKS = [
  0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000,
];
/** Up to this many hours listed a dot is solid; past the last it is faintest. */
const FADE: Array<[hours: number, opacity: number]> = [
  [24, 1],
  [72, 0.6],
];
const FAINTEST = 0.3;

const opacityOf = (r: Offer) =>
  r.hours === undefined ? 1 : (FADE.find(([h]) => (r.hours ?? 0) <= h)?.[1] ?? FAINTEST);

/** Whole, round steps: about six ticks between `lo` and `hi`. */
function scoreTicks(lo: number, hi: number): number[] {
  const rough = (hi - lo) / 6;
  const unit = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(1, ([1, 2, 5, 10].find((n) => n * unit >= rough) ?? 10) * unit);
  const out: number[] = [];
  for (let t = Math.ceil(lo / step) * step; t <= hi; t += step) out.push(t);
  return out;
}

export function MarketPlot({
  offers: rivals,
  item: score,
  good = () => false,
  ask,
  sold = [],
}: {
  offers: readonly Offer[];
  /** The score of the item being priced, if one is. */
  item?: number;
  /** Which are as good as it: more than the score can go into that. */
  good?: (o: Offer) => boolean;
  /** Its asking price in divines, once it has one. */
  ask?: number;
  /** The user's own sales, to see the asks against. */
  sold?: ReadonlyArray<{ id: string; name: string; score: number; divine: number }>;
}) {
  const box = useRef<HTMLDivElement>(null);
  const width = useWidth(box);
  const [hover, setHover] = useState<Offer>();
  const sums = [...rivals, ...sold].map((r) => r.score).concat(score ?? []);
  const pad = Math.max(4, (Math.max(...sums) - Math.min(...sums)) * 0.05);
  const lo = Math.min(...sums) - pad;
  const hi = Math.max(...sums) + pad;
  const prices = [...rivals, ...sold].map((r) => r.divine).concat(ask || []);
  const bottom = Math.log(Math.min(...prices) / 1.25);
  const top = Math.log(Math.max(...prices) * 1.25);
  const x = (s: number) => PAD.left + ((s - lo) / (hi - lo)) * (width - PAD.left - PAD.right);
  const y = (d: number) =>
    PAD.top + ((top - Math.log(d)) / (top - bottom)) * (HEIGHT - PAD.top - PAD.bottom);
  const beats = (r: Offer) => (ask === undefined || r.divine < ask) && good(r);

  // Nearest dot within 24px: no need to land on one.
  const nearest = (px: number, py: number) => {
    const by = rivals.map((r) => ({ r, d: Math.hypot(x(r.score) - px, y(r.divine) - py) }));
    const best = by.sort((a, b) => a.d - b.d)[0];
    setHover(best && best.d <= 24 ? best.r : undefined);
  };
  const label = `${rivals.length} listings by score and price${score === undefined ? "" : `; this item scores ${score}`}`;
  return (
    <div ref={box} className="market-plot">
      {width > 0 && (
        <svg
          width={width}
          height={HEIGHT}
          role="img"
          aria-label={label}
          onMouseMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            nearest(e.clientX - r.left, e.clientY - r.top);
          }}
          onMouseLeave={() => setHover(undefined)}
        >
          {PRICE_TICKS.filter((t) => Math.log(t) > bottom && Math.log(t) < top).map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} stroke="var(--line)" />
              <text x={PAD.left - 6} y={y(t) + 3.5} textAnchor="end" className="score-chart__tick">
                {t}
              </text>
            </g>
          ))}
          <text x={2} y={9} className="score-chart__tick">
            div
          </text>
          <text x={2} y={HEIGHT - 8} className="score-chart__tick">
            score
          </text>
          {scoreTicks(lo, hi).map((t) => (
            <text key={t} x={x(t)} y={HEIGHT - 8} textAnchor="middle" className="score-chart__tick">
              {t}
            </text>
          ))}
          {score !== undefined && (
            <>
              <line
                className="market-plot__own"
                x1={x(score)}
                x2={x(score)}
                y1={PAD.top}
                y2={HEIGHT - PAD.bottom}
              />
              <text x={x(score)} y={10} textAnchor="middle" className="market-plot__label">
                this item {score}
              </text>
            </>
          )}
          {ask !== undefined && (
            <>
              <line
                className="market-plot__own"
                x1={PAD.left}
                x2={width - PAD.right}
                y1={y(ask)}
                y2={y(ask)}
              />
              <text
                x={width - PAD.right}
                y={y(ask) - 5}
                textAnchor="end"
                className="market-plot__label"
              >
                your ask
              </text>
            </>
          )}
          {rivals.map((r) => (
            <circle
              key={r.key}
              cx={x(r.score)}
              cy={y(r.divine)}
              r={hover === r ? 6 : 4.5}
              fill={beats(r) ? "var(--gold-bright)" : "var(--text-muted)"}
              fillOpacity={hover === r ? 1 : opacityOf(r)}
              stroke="var(--bg-2)"
              strokeWidth={1.5}
            />
          ))}
          {sold.map((s) => (
            <circle
              key={s.id}
              className="market-plot__sold"
              cx={x(s.score)}
              cy={y(s.divine)}
              r={4}
              fill="none"
              stroke="var(--gain)"
              strokeWidth={2}
            >
              <title>
                {s.name}, scoring {s.score}: sold
              </title>
            </circle>
          ))}
        </svg>
      )}
      {hover && (
        <div
          className="popover market-plot__tip"
          style={
            x(hover.score) > width / 2
              ? { right: width - x(hover.score) + 12 }
              : { left: x(hover.score) + 12 }
          }
        >
          <div>
            <b>
              <MoneyText divine={hover.divine} />
            </b>{" "}
            <span className="subtle">
              scoring {hover.score}
              {hover.hours !== undefined && `, listed ${durationText(hover.hours / 24)}`}
            </span>
          </div>
          <div className="dim">
            {hover.listing.name}
            {hover.listing.corrupted && <span className="loss"> corrupted</span>}
          </div>
          {hover.listing.modifiers
            .filter((m) => m.kind !== "rune")
            .map((m, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: static per listing, and lines can repeat
              <div key={i} className={`mod mod--${m.kind ?? "explicit"}`}>
                {m.tier && <span className="dim market-plot__tier">{m.tier}</span>}
                {m.text}
              </div>
            ))}
        </div>
      )}
      <div className="market-plot__legend">
        {score !== undefined && (
          <span>
            <i style={{ background: "var(--gold-bright)" }} />
            as good or better{ask !== undefined && ", for less"}
          </span>
        )}
        <span>
          <i style={{ background: "var(--text-muted)" }} />
          {score === undefined ? "for sale" : "the rest"}
        </span>
        {sold.length > 0 && (
          <span>
            <i style={{ border: "2px solid var(--gain)" }} />
            you sold
          </span>
        )}
        <span>fainter: listed over a day, over three</span>
      </div>
    </div>
  );
}
