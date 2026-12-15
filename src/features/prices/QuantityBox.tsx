// The toolbox's small "×n" box: over the icons for every row, or on one row to price that many.
import { type KeyboardEvent, useState } from "react";

/**
 * A quiet "×1" that prices a row (or every row) for that many. Typing
 * reprices at once; emptying it, or Escape, goes back to what it
 * inherits. Lit only while it holds a value of its own.
 */
export function QuantityBox({
  value,
  own,
  label,
  title,
  onChange,
}: {
  /** What the row is priced for now. */
  value: number;
  /** Whether `value` was typed here, not inherited. */
  own: boolean;
  label: string;
  title: string;
  /** A positive number, or undefined to inherit again. */
  onChange: (n: number | undefined) => void;
}) {
  // While typing, the text as typed ("", "1."); otherwise the value.
  const [text, setText] = useState<string>();
  const key = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      onChange(undefined);
      setText(undefined);
      e.currentTarget.blur();
    } else if (e.key === "Enter") e.currentTarget.blur();
  };
  return (
    <label className={`conv__qty ${own ? "conv__qty--own" : ""}`} title={title}>
      ×
      <input
        aria-label={label}
        inputMode="decimal"
        value={text ?? String(value)}
        size={Math.max(1, (text ?? String(value)).length)}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => {
          setText(e.target.value);
          const n = Number(e.target.value);
          onChange(e.target.value.trim() !== "" && Number.isFinite(n) && n > 0 ? n : undefined);
        }}
        onBlur={() => setText(undefined)}
        onKeyDown={key}
      />
    </label>
  );
}
