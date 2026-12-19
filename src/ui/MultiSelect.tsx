// A select that takes several values: a button naming what is chosen, a popover of checkable options.
import { useRef, useState } from "react";
import { IconCheck } from "./icons";
import { useClickOutside } from "./useClickOutside";

export interface MultiOption {
  key: string;
  label: string;
  /** Quiet text after the label: a count. */
  hint?: string;
}

/**
 * Sits in a row of plain selects and looks like one. Nothing chosen reads
 * as `none` ("Any score"); one chosen reads as its label; more, as how
 * many. Checking stays open, so several can be picked in a row; Escape or
 * a click outside closes it.
 */
export function MultiSelect({
  options,
  value,
  onChange,
  none,
  noun,
  title,
}: {
  options: MultiOption[];
  value: readonly string[];
  onChange: (keys: string[]) => void;
  /** Shown when nothing is chosen. */
  none: string;
  /** "scores": "3 scores" when several are chosen. */
  noun: string;
  title?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  useClickOutside(ref, open, () => setOpen(false));

  const chosen = new Set(value);
  const one = value.length === 1 ? options.find((o) => o.key === value[0]) : undefined;
  const text = value.length === 0 ? none : (one?.label ?? `${value.length} ${noun}`);
  const toggle = (key: string) =>
    onChange(chosen.has(key) ? value.filter((k) => k !== key) : [...value, key]);

  return (
    <span
      ref={ref}
      style={{ position: "relative" }}
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false);
      }}
    >
      <button
        type="button"
        className={`input multiselect ${value.length > 0 ? "multiselect--set" : ""}`}
        title={title}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        {text}
      </button>
      {open && (
        <div
          className="popover"
          role="listbox"
          aria-multiselectable
          style={{ right: 0, top: "100%" }}
        >
          {options.map((o) => (
            <button
              key={o.key}
              type="button"
              role="option"
              aria-selected={chosen.has(o.key)}
              className={`popover__item multiselect__item ${chosen.has(o.key) ? "popover__item--active" : ""}`}
              onClick={() => toggle(o.key)}
            >
              <span className="multiselect__check">{chosen.has(o.key) && <IconCheck />}</span>
              <span className="grow">{o.label}</span>
              {o.hint && <span className="dim">{o.hint}</span>}
            </button>
          ))}
          {value.length > 0 && (
            <button
              type="button"
              className="popover__item multiselect__item dim"
              onClick={() => {
                onChange([]);
                setOpen(false);
              }}
            >
              <span className="multiselect__check" />
              {none}
            </button>
          )}
        </div>
      )}
    </span>
  );
}
