/**
 * Every list that grows with the user's data renders through here: only the
 * rows near the viewport are in the DOM, the rest are spacer height. Rows
 * measure themselves, so a row that opens into its dossier just grows.
 *
 * Rows stay in normal flow between two spacers (no absolute positioning), so
 * popovers inside a row layer as they always did and a table keeps its
 * columns: in `table` mode each row is its own <tbody> in the caller's table.
 *
 * The page scrolls in the app's `[data-scroll-root]`, not the window; the
 * list works out where it sits in it and follows when things above it move.
 */
import { useVirtualizer } from "@tanstack/react-virtual";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

export interface VirtualListProps<T> {
  items: readonly T[];
  getKey: (item: T) => string;
  renderItem: (item: T, index: number) => ReactNode;
  /** Typical closed-row height in px; rows are measured once rendered. */
  estimateSize: number;
  /** Rows are <tbody> sections of the caller's <table>, spanning `columns`. */
  table?: { columns: number };
  /** Space below each row, px (div mode). Replaces a flex `gap`. */
  gap?: number;
  className?: string;
  /** Scroll this row into view when it is (or becomes) one of `items`. */
  reveal?: string;
  onRevealed?: () => void;
}

export function VirtualList<T>({
  items,
  getKey,
  renderItem,
  estimateSize,
  table,
  gap = 0,
  className,
  reveal,
  onRevealed,
}: VirtualListProps<T>) {
  const topRef = useRef<HTMLElement | null>(null);
  const [scrollEl, setScrollEl] = useState<HTMLElement | null>(null);
  const [margin, setMargin] = useState(0);

  useLayoutEffect(() => {
    const top = topRef.current;
    const root = top?.closest<HTMLElement>("[data-scroll-root]") ?? null;
    setScrollEl(root);
    if (!top || !root) return;
    // Where the list starts inside the scrolled content. Anything above it
    // changing height changes the page height, which is what is observed.
    const measure = () => {
      const m = top.getBoundingClientRect().top - root.getBoundingClientRect().top + root.scrollTop;
      setMargin((prev) => (Math.abs(prev - m) >= 1 ? m : prev));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(root.firstElementChild ?? root);
    return () => ro.disconnect();
  }, []);

  const v = useVirtualizer({
    count: items.length,
    getScrollElement: () => scrollEl,
    estimateSize: () => estimateSize + gap,
    getItemKey: (i) => {
      const item = items[i];
      return item === undefined ? i : getKey(item);
    },
    overscan: 6,
    scrollPaddingStart: 80,
    scrollMargin: margin,
    initialRect: { width: 0, height: typeof window === "undefined" ? 800 : window.innerHeight },
  });

  const revealed = useRef<string>(undefined);
  useEffect(() => {
    if (!reveal || revealed.current === reveal || !scrollEl) return;
    const i = items.findIndex((it) => getKey(it) === reveal);
    if (i < 0) return;
    revealed.current = reveal;
    // Top-aligned, not centred: a revealed row usually opens, and its main
    // line (where the cursor lands) must stay in view however tall it grows.
    v.scrollToIndex(i, { align: "start" });
    onRevealed?.();
  }, [reveal, items, getKey, scrollEl, v, onRevealed]);
  useEffect(() => {
    if (!reveal) revealed.current = undefined;
  }, [reveal]);

  const rows = v.getVirtualItems();
  // Rows are placed from the top of the page's content, the total is the list's alone. Never below
  // zero: a browser drops a negative height and keeps the one before, as tall as the list once was.
  const before = Math.max(0, (rows[0]?.start ?? margin) - margin);
  const after = Math.max(0, v.getTotalSize() - ((rows.at(-1)?.end ?? margin) - margin));

  const body = rows.map((r) => {
    const item = items[r.index];
    if (item === undefined) return null;
    const content = renderItem(item, r.index);
    return table ? (
      <tbody key={r.key} data-index={r.index} ref={v.measureElement} className="vrow">
        {content}
      </tbody>
    ) : (
      <div
        key={r.key}
        data-index={r.index}
        ref={v.measureElement}
        style={gap ? { paddingBottom: gap } : undefined}
      >
        {content}
      </div>
    );
  });

  if (table) {
    const spacer = (height: number, ref?: (el: HTMLElement | null) => void) => (
      <tbody ref={ref} className="vspacer" aria-hidden>
        <tr>
          <td colSpan={table.columns} style={{ height }} />
        </tr>
      </tbody>
    );
    return (
      <>
        {spacer(before, (el) => {
          topRef.current = el;
        })}
        {body}
        {spacer(after)}
      </>
    );
  }
  return (
    <div className={className}>
      <div
        ref={(el) => {
          topRef.current = el;
        }}
        style={{ height: before }}
        aria-hidden
      />
      {body}
      <div style={{ height: after }} aria-hidden />
    </div>
  );
}

/**
 * Which rows are expanded. Lives above a VirtualList because a row scrolled
 * out of view unmounts, and must come back open if it was.
 */
export function useOpenRows(): {
  isOpen: (key: string) => boolean;
  toggle: (key: string) => void;
  open: (key: string) => void;
} {
  const [openKeys, setOpenKeys] = useState<ReadonlySet<string>>(() => new Set());
  const toggle = useCallback(
    (key: string) =>
      setOpenKeys((s) => {
        const next = new Set(s);
        if (!next.delete(key)) next.add(key);
        return next;
      }),
    [],
  );
  const open = useCallback(
    (key: string) => setOpenKeys((s) => (s.has(key) ? s : new Set(s).add(key))),
    [],
  );
  return useMemo(
    () => ({ isOpen: (key) => openKeys.has(key), toggle, open }),
    [openKeys, toggle, open],
  );
}
