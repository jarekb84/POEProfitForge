// One item on the repricing shelf: its name as the game shows it, how long it has waited, its price, and the one to type next.
import { type KeyboardEvent, useState } from "react";
import type { Item } from "@/domain/batch";
import { displayName } from "@/domain/item-text/types";
import { CHAOS, currencyAbbrev, DIVINE, EXALTED, type Money } from "@/domain/money";
import { slideStart } from "@/features/repricing/slide";
import { CurrencyIcon } from "@/ui/primitives";
import { clockTime, durationText } from "@/ui/time";
import type { Planned } from "./plan";
import type { Cut } from "./rounds";

const DAY_MS = 86_400_000;

export interface TileActions {
  /** The suggested price, set in the game. */
  onCut: (cut: Cut) => void;
  /** Another one, typed. */
  onPrice: (item: Item, price: Money) => void;
  onKeep: (item: Item) => void;
  onUndo: (item: Item, done: "cut" | "kept") => void;
  /** The item in full, on the Unsold tab. */
  onOpen: (item: Item) => void;
}

export function ShelfTile({
  planned: { item, price, cut, next, done },
  kind,
  now,
  found,
  actions,
}: {
  planned: Planned;
  /** The tab's name ("Rings"): a base needn't repeat it. */
  kind: string;
  now: number;
  /** A paste landed on it. */
  found: boolean;
  actions: TileActions;
}) {
  const [typing, setTyping] = useState(false);
  const shown = item.result ?? item.base;
  const state = done ? "done" : cut ? "due" : "hold";
  const start = slideStart(item);
  const last = item.expected?.at(-1);
  const since = (at: string) => durationText(Math.max(0, now - Date.parse(at)) / DAY_MS);
  /** Percent off what was first asked. */
  const off = start && last ? Math.round((1 - last.price.divine / start.price.divine) * 100) : 0;
  const base = shown.baseType ?? "";
  const short = base.replace(new RegExp(`\\s*${kind.replace(/s$/, "")}$`), "") || base;

  return (
    <div className={`tile-item tile-item--${state} ${found ? "tile-item--found" : ""}`}>
      <button
        type="button"
        className="tile-item__name"
        title={`${displayName(shown)}, ${base}${item.grade ? `, graded ${Math.round(item.grade.score)}` : ""}\nOpen it on Unsold`}
        onClick={() => actions.onOpen(item)}
      >
        {displayName(shown)}
      </button>
      <div className="tile-item__line">
        <span className="tile-item__base" title={base}>
          {short}
        </span>
        {start && last && (
          <span
            className="dim tile-item__ages"
            title={`For sale ${since(start.at)}${last === start ? ", at its first price" : `. Asked ${said(start.price)} at first; ${said(last.price)} for ${since(last.at)}`}`}
          >
            {since(start.at)}
            {off > 0 && ` · −${off}%`}
          </span>
        )}
        {state === "due" && (
          <button
            type="button"
            className="tile-item__quiet tile-item__keep"
            title="Leave it at its price: a later round asks again"
            onClick={() => actions.onKeep(item)}
          >
            keep
          </button>
        )}
      </div>
      <div className="tile-item__line">
        {typing ? (
          <PriceInput
            price={price}
            onDone={(p) => {
              setTyping(false);
              if (p) actions.onPrice(item, p);
            }}
          />
        ) : (
          <button
            type="button"
            className="tile-item__price"
            title="Listed at this. Click to type another price"
            onClick={() => setTyping(true)}
          >
            {done && <span className="gain">✓</span>}
            <Amount money={price} />
          </button>
        )}
        {done ? (
          <button
            type="button"
            className="tile-item__quiet"
            onClick={() => actions.onUndo(item, done)}
          >
            Undo
          </button>
        ) : cut ? (
          <button
            type="button"
            className="btn btn--sm tile-item__cut"
            title={`Set ${said(cut.to)} in the game, then click: it is recorded here`}
            onClick={() => actions.onCut(cut)}
          >
            <Amount money={cut.to} />
          </button>
        ) : (
          <span
            className="tile-item__hold"
            title={
              next
                ? `The next cut is for the ${clockTime(next)} round`
                : "No cut in the rounds up to tomorrow morning"
            }
          >
            {next ? clockTime(next) : "hold"}
          </span>
        )}
      </div>
    </div>
  );
}

const said = (m: Money) => `${m.amount} ${currencyAbbrev(m.currency)}`;

function Amount({ money }: { money: Money }) {
  return (
    <span className="money">
      <span className="num">{money.amount}</span>
      <CurrencyIcon currency={money.currency} size={16} />
    </span>
  );
}

const TYPED = [DIVINE, CHAOS, EXALTED];

/** "45", or "50c", "3d", "20e" to change the currency. */
function readPrice(text: string, currency: string): Money | undefined {
  const m = /^\s*(\d+(?:[.,]\d+)?)\s*([a-z]*)\s*$/i.exec(text);
  const amount = Number(m?.[1]?.replace(",", "."));
  const unit = m?.[2]?.toLowerCase();
  const typed = unit ? TYPED.find((c) => currencyAbbrev(c)[0] === unit[0]) : currency;
  return typed && amount > 0 ? { amount, currency: typed } : undefined;
}

/** One small field: Enter or leaving keeps what was typed, Escape leaves it as it was. */
function PriceInput({ price, onDone }: { price: Money; onDone: (p: Money | undefined) => void }) {
  const [text, setText] = useState(String(price.amount));
  const read = readPrice(text, price.currency);
  const changed = read && (read.amount !== price.amount || read.currency !== price.currency);
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") e.currentTarget.blur();
    if (e.key === "Escape") onDone(undefined);
  };
  return (
    <span className="row" style={{ gap: 3 }}>
      <input
        className="input input--sm input--num"
        style={{ width: 52 }}
        ref={(el) => {
          if (el && document.activeElement !== el) el.select();
        }}
        value={text}
        title="A price; add c, d or e for chaos, divines or exalts. Enter keeps it"
        onChange={(e) => setText(e.target.value)}
        onKeyDown={onKeyDown}
        onBlur={() => onDone(changed ? read : undefined)}
      />
      <CurrencyIcon currency={read?.currency ?? price.currency} size={16} />
    </span>
  );
}
