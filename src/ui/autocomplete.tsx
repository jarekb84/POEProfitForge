import {
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from "react";

export interface Suggestion<T> {
  key: string;
  label: ReactNode;
  value: T;
}

/**
 * Text input with a suggestion popover. `suggest` runs on every keystroke;
 * arrows move, Enter or Tab pick, Escape closes. Selecting calls `onPick`;
 * typing a value that matches nothing and pressing Enter calls `onFreeText`
 * when provided. Tab with nothing to pick behaves normally.
 */
export function Autocomplete<T>({
  placeholder,
  suggest,
  onPick,
  onFreeText,
  autoFocus,
  size = "md",
  clearOnPick = true,
  initial = "",
  width,
  inputRef,
}: {
  placeholder?: string;
  suggest: (q: string) => Suggestion<T>[];
  onPick: (v: T) => void;
  onFreeText?: (text: string) => void;
  autoFocus?: boolean;
  size?: "sm" | "md";
  clearOnPick?: boolean;
  initial?: string;
  width?: number | string;
  /** For callers that need to send focus back here later. */
  inputRef?: RefObject<HTMLInputElement | null>;
}) {
  const [q, setQ] = useState(initial);
  // A field that takes focus on mount is being typed into: offer at once.
  const [open, setOpen] = useState(autoFocus ?? false);
  const [active, setActive] = useState(0);
  const items = open ? suggest(q) : [];
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  const pick = (s: Suggestion<T>) => {
    onPick(s.value);
    setOpen(false);
    if (clearOnPick) setQ("");
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((a) => Math.min(a + 1, Math.max(items.length - 1, 0)));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const s = items[active];
      if (s) pick(s);
      else if (onFreeText && q.trim()) {
        onFreeText(q.trim());
        if (clearOnPick) setQ("");
        setOpen(false);
      }
    } else if (e.key === "Tab" && !e.shiftKey) {
      // Tab commits the highlighted suggestion instead of wandering into the popover.
      const s = items[active];
      if (s) {
        e.preventDefault();
        pick(s);
      }
    } else if (e.key === "Escape") setOpen(false);
  };

  return (
    <div ref={wrap} style={{ position: "relative", width }}>
      <input
        ref={inputRef}
        className={`input ${size === "sm" ? "input--sm" : ""}`}
        style={{ width: "100%" }}
        placeholder={placeholder}
        value={q}
        // biome-ignore lint/a11y/noAutofocus: the field is the primary action of its container
        autoFocus={autoFocus}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
          setActive(0);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKey}
      />
      {open && items.length > 0 && (
        <div className="popover" style={{ top: "100%", left: 0, marginTop: 4, minWidth: "100%" }}>
          {items.map((s, i) => (
            <div
              key={s.key}
              className={`popover__item ${i === active ? "popover__item--active" : ""}`}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(s);
              }}
              onMouseEnter={() => setActive(i)}
              role="option"
              aria-selected={i === active}
              tabIndex={-1}
            >
              {s.label}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
