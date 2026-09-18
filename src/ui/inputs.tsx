import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from "react";

/** Click-to-edit text. Enter commits, Escape reverts, blur commits. */
export function InlineText({
  value,
  onCommit,
  className,
  placeholder,
  as = "span",
}: {
  value: string;
  onCommit: (v: string) => void;
  className?: string;
  placeholder?: string;
  as?: "span" | "h1" | "h2";
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  useEffect(() => {
    if (!editing) setDraft(value);
  }, [value, editing]);

  if (editing) {
    return (
      <input
        className={`input input--inline ${className ?? ""}`}
        value={draft}
        placeholder={placeholder}
        // biome-ignore lint/a11y/noAutofocus: entering edit mode should place the caret
        autoFocus
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          setEditing(false);
          if (draft.trim() && draft !== value) onCommit(draft.trim());
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
          if (e.key === "Escape") {
            setDraft(value);
            setEditing(false);
          }
        }}
      />
    );
  }
  const Tag = as;
  return (
    <Tag
      className={className}
      onClick={() => setEditing(true)}
      onKeyDown={(e) => e.key === "Enter" && setEditing(true)}
      title="Click to rename"
      style={{ cursor: "text" }}
      tabIndex={0}
    >
      {value || <span className="dim">{placeholder}</span>}
    </Tag>
  );
}

/** Number field that commits on blur/Enter and never fights the user mid-typing. */
export function NumberField({
  value,
  onCommit,
  min,
  step,
  width = 70,
  size = "sm",
  suffix,
  placeholder,
}: {
  value: number | undefined;
  onCommit: (v: number | undefined) => void;
  min?: number;
  step?: number;
  width?: number;
  size?: "sm" | "md";
  suffix?: ReactNode;
  placeholder?: string;
}) {
  const [text, setText] = useState(value === undefined ? "" : String(value));
  useEffect(() => {
    setText(value === undefined ? "" : String(value));
  }, [value]);
  const commit = () => {
    if (text.trim() === "") {
      if (value !== undefined) onCommit(undefined);
      return;
    }
    const n = Number.parseFloat(text);
    if (Number.isFinite(n) && n !== value) onCommit(n);
    else if (!Number.isFinite(n)) setText(value === undefined ? "" : String(value));
  };
  return (
    <span className="row" style={{ gap: 3 }}>
      <input
        className={`input input--num ${size === "sm" ? "input--sm" : ""}`}
        style={{ width }}
        inputMode="decimal"
        min={min}
        step={step}
        placeholder={placeholder}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        }}
      />
      {suffix}
    </span>
  );
}

export interface Suggestion<T> {
  key: string;
  label: ReactNode;
  value: T;
}

/**
 * Text input with a suggestion popover. `suggest` runs on every keystroke;
 * arrows/Enter pick, Escape closes. Selecting calls `onPick`; typing a value
 * that matches nothing and pressing Enter calls `onFreeText` when provided.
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
}) {
  const [q, setQ] = useState(initial);
  const [open, setOpen] = useState(false);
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
    } else if (e.key === "Escape") setOpen(false);
  };

  return (
    <div ref={wrap} style={{ position: "relative", width }}>
      <input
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

/** Two-step delete: first click arms, second confirms. No modal. */
export function ConfirmButton({
  onConfirm,
  children,
  confirmText = "Sure?",
  className = "btn btn--ghost btn--sm btn--danger",
  title,
}: {
  onConfirm: () => void;
  children: ReactNode;
  confirmText?: string;
  className?: string;
  title?: string;
}) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 2500);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <button
      type="button"
      className={className}
      title={title}
      onClick={(e) => {
        e.stopPropagation();
        if (armed) {
          setArmed(false);
          onConfirm();
        } else setArmed(true);
      }}
    >
      {armed ? confirmText : children}
    </button>
  );
}
