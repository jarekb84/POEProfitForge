import {
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from "react";
import { IconEdit, IconPlus } from "./icons";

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
      className={`inline-edit ${className ?? ""}`}
      onClick={() => setEditing(true)}
      onKeyDown={(e) => e.key === "Enter" && setEditing(true)}
      title="Click to edit"
      style={{ cursor: "text" }}
      tabIndex={0}
    >
      {value || <span className="dim">{placeholder}</span>}
      <IconEdit className="inline-edit__pen" />
    </Tag>
  );
}

/**
 * Optional free-text notes — learnings, why a variant was a bad idea, what to
 * try next. Absent until asked for: a small "+ Notes" button when empty, the
 * text itself (click to edit) once written. Multi-line: Enter is a newline,
 * Ctrl+Enter or blur commits, Escape reverts. Emptying the text removes it.
 */
export function NotesField({
  value,
  onCommit,
  placeholder = "What did this teach you? Why did it work, or not?",
}: {
  value: string | undefined;
  onCommit: (v: string | undefined) => void;
  placeholder?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value ?? "");
  // Thirty bullet points are worth keeping, not worth the screen: long notes
  // rest at two lines with a "more" toggle.
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    if (!editing) setDraft(value ?? "");
  }, [value, editing]);
  // The peek skips blank lines: a heading and its first bullet, not a heading and a gap.
  const lines = (value ?? "").split("\n").filter((l) => l.trim());
  const long = lines.length > NOTES_PEEK_LINES || (value?.length ?? 0) > 220;
  const shown = long && !expanded ? lines.slice(0, NOTES_PEEK_LINES).join("\n") : value;

  const commit = () => {
    setEditing(false);
    const next = draft.trim();
    if (next !== (value ?? "")) onCommit(next || undefined);
  };

  if (editing) {
    return (
      <textarea
        className="input notes__editor"
        value={draft}
        placeholder={placeholder}
        rows={Math.min(14, Math.max(4, draft.split("\n").length + 1))}
        // biome-ignore lint/a11y/noAutofocus: entering edit mode should place the caret
        autoFocus
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey))
            (e.target as HTMLTextAreaElement).blur();
          if (e.key === "Escape") {
            setDraft(value ?? "");
            setEditing(false);
          }
        }}
      />
    );
  }
  if (!value) {
    return (
      <button
        type="button"
        className="btn btn--ghost btn--sm notes__add"
        onClick={() => setEditing(true)}
        title="Add notes"
      >
        <IconPlus /> Notes
      </button>
    );
  }
  return (
    <div className="stack" style={{ gap: 2 }}>
      <div
        className="notes inline-edit"
        onClick={() => setEditing(true)}
        onKeyDown={(e) => e.key === "Enter" && setEditing(true)}
        title="Click to edit"
        role="button"
        tabIndex={0}
      >
        <div className={`notes__text ${long && !expanded ? "notes__text--peek" : ""}`}>{shown}</div>
        <IconEdit className="inline-edit__pen" />
      </div>
      {long && (
        <button
          type="button"
          className="btn btn--ghost btn--sm notes__more"
          onClick={() => setExpanded((x) => !x)}
        >
          {expanded ? "less" : "… more"}
        </button>
      )}
    </div>
  );
}

/** Lines of a long note shown while collapsed. */
const NOTES_PEEK_LINES = 2;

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
  autoFocus,
  onKeyDown,
  title,
}: {
  value: number | undefined;
  onCommit: (v: number | undefined) => void;
  min?: number;
  step?: number;
  width?: number;
  size?: "sm" | "md";
  suffix?: ReactNode;
  placeholder?: string;
  autoFocus?: boolean;
  /** Runs before the field's own Enter handling; call preventDefault to take over a key. */
  onKeyDown?: (e: KeyboardEvent<HTMLInputElement>) => void;
  title?: string;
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
        title={title}
        value={text}
        // biome-ignore lint/a11y/noAutofocus: used to continue a keyboard flow into a freshly added row
        autoFocus={autoFocus}
        onFocus={(e) => e.target.select()}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          onKeyDown?.(e);
          if (e.defaultPrevented) return;
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        }}
      />
      {suffix}
    </span>
  );
}

/**
 * ↑/↓ inside a table move focus to the same column in the previous/next row.
 * Attach to `<tbody onKeyDown>`. Fields commit on blur, so moving is saving.
 */
export function moveFocusInColumn(e: KeyboardEvent<HTMLElement>): void {
  if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
  const target = e.target as HTMLElement;
  const cell = target.closest("td");
  const row = cell?.parentElement;
  if (!cell || !(row instanceof HTMLTableRowElement)) return;
  const sibling = e.key === "ArrowDown" ? row.nextElementSibling : row.previousElementSibling;
  const nextCell = sibling?.children[cell.cellIndex];
  const focusable = nextCell?.querySelector<HTMLElement>("input, button, [tabindex]");
  if (!focusable) return;
  e.preventDefault();
  focusable.focus();
}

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
