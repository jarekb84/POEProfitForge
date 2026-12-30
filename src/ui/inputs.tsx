// Small inputs: text edited in place, numbers, a button that asks twice.
import { type KeyboardEvent, type ReactNode, useEffect, useState } from "react";
import { IconEdit, IconPlus } from "./icons";

/**
 * Click-to-edit text. Enter commits, Escape reverts, blur commits. Emptying
 * it reverts, unless `allowEmpty` (then it commits "").
 */
export function InlineText({
  value,
  onCommit,
  className,
  placeholder,
  title = "Click to edit",
  allowEmpty = false,
  as = "span",
}: {
  value: string;
  onCommit: (v: string) => void;
  className?: string;
  placeholder?: string;
  title?: string;
  allowEmpty?: boolean;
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
          if ((draft.trim() || allowEmpty) && draft.trim() !== value) onCommit(draft.trim());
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
      title={title}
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
 * A caller that keeps its own "add notes" control elsewhere mounts it
 * `editing` and hears `onDone` when the editor closes.
 */
export function NotesField({
  value,
  onCommit,
  placeholder = "What did this teach you? Why did it work, or not?",
  editing: startEditing = false,
  onDone,
}: {
  value: string | undefined;
  onCommit: (v: string | undefined) => void;
  placeholder?: string;
  editing?: boolean;
  onDone?: () => void;
}) {
  const [editing, setEditingState] = useState(startEditing);
  const setEditing = (on: boolean) => {
    setEditingState(on);
    if (!on) onDone?.();
  };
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
