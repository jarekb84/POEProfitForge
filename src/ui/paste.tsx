import { type ReactNode, useEffect, useRef } from "react";
import { looksLikeItemText } from "@/domain/item-text/parse";

/**
 * Page-level paste capture. While mounted, pasting item text anywhere on the
 * page — without clicking into a field first — invokes `onItemText`. Pastes
 * into real inputs are left alone unless the text is unmistakably an item.
 */
export function usePageItemPaste(onItemText: ((text: string) => void) | undefined): void {
  const ref = useRef(onItemText);
  ref.current = onItemText;
  useEffect(() => {
    if (!onItemText) return;
    const onPaste = (e: ClipboardEvent) => {
      const text = e.clipboardData?.getData("text/plain") ?? "";
      if (!looksLikeItemText(text)) return;
      const target = e.target as HTMLElement | null;
      const inField =
        target &&
        (target.tagName === "INPUT" ||
          (target.tagName === "TEXTAREA" && !target.dataset.pasteCatcher) ||
          target.isContentEditable);
      // A single-line input can never usefully receive item text.
      if (inField && target?.tagName !== "INPUT") return;
      e.preventDefault();
      ref.current?.(text);
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, [onItemText]);
}

/**
 * A visible drop target for item text. Clicking it focuses a hidden textarea
 * so the next Ctrl+V lands here even when the page-level capture is off.
 */
export function PasteBox({
  onItemText,
  children,
  active,
}: {
  onItemText: (text: string) => void;
  children?: ReactNode;
  active?: boolean;
}) {
  const ta = useRef<HTMLTextAreaElement>(null);
  return (
    <div
      className={`paste ${active ? "paste--active" : ""}`}
      onClick={() => ta.current?.focus()}
      onKeyDown={(e) => {
        if (e.key === "Enter") ta.current?.focus();
      }}
      role="button"
      tabIndex={0}
    >
      <textarea
        ref={ta}
        data-paste-catcher="1"
        aria-label="Paste item text"
        tabIndex={-1}
        onPaste={(e) => {
          const text = e.clipboardData.getData("text/plain");
          e.preventDefault();
          if (text.trim()) onItemText(text);
        }}
        onChange={() => {}}
        value=""
      />
      {children ?? (
        <span>
          Copy an item in-game, then <kbd>Ctrl</kbd>+<kbd>V</kbd> anywhere on this page.
        </span>
      )}
    </div>
  );
}
