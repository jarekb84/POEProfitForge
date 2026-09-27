// Drag-to-reorder for a short list: a grip starts the drag, any row takes the drop.
import { type DragEvent, useState } from "react";
import { IconGrip } from "./icons";

/** `entries` with the one at `from` moved to index `to`. */
export function moveEntry<T>(entries: T[], from: number, to: number): T[] {
  const out = [...entries];
  const [moved] = out.splice(from, 1);
  if (moved === undefined) return entries;
  out.splice(to, 0, moved);
  return out;
}

/**
 * State for one reorderable list. Spread `row(i, classes)` on each row (the drop
 * target, with a gold line where it will land) and render `<DragGrip
 * {...grip(i)} />` inside it. `onMove` gets list indices.
 */
export function useDragOrder(onMove: (from: number, to: number) => void) {
  const [from, setFrom] = useState<number>();
  const [over, setOver] = useState<number>();
  const end = () => {
    setFrom(undefined);
    setOver(undefined);
  };
  return {
    row: (i: number, className = "") => ({
      className: [
        "drag-row",
        className,
        from === i ? "drag-row--dragging" : "",
        over === i && from !== undefined && from !== i
          ? from < i
            ? "drag-row--drop-after"
            : "drag-row--drop-before"
          : "",
      ].join(" "),
      onDragOver: (ev: DragEvent) => {
        if (from === undefined) return;
        ev.preventDefault();
        ev.dataTransfer.dropEffect = "move";
        setOver(i);
      },
      onDrop: (ev: DragEvent) => {
        ev.preventDefault();
        if (from !== undefined && from !== i) onMove(from, i);
        end();
      },
    }),
    grip: (i: number) => ({
      onStart: () => setFrom(i),
      onEnd: end,
    }),
  };
}

/** The handle: drags its closest `.drag-row` as the ghost image. */
export function DragGrip({
  onStart,
  onEnd,
  title = "Drag to reorder",
}: {
  onStart: () => void;
  onEnd: () => void;
  title?: string;
}) {
  return (
    <span
      className="drag-grip"
      draggable
      title={title}
      role="presentation"
      onClick={(ev) => ev.stopPropagation()}
      onDragStart={(ev) => {
        const row = ev.currentTarget.closest(".drag-row");
        if (row) ev.dataTransfer.setDragImage(row, 12, 12);
        ev.dataTransfer.effectAllowed = "move";
        ev.dataTransfer.setData("text/plain", "reorder");
        onStart();
      }}
      onDragEnd={onEnd}
    >
      <IconGrip />
    </span>
  );
}
