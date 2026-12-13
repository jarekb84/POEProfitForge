// A hover tip in two steps: the name at once, the details after a short dwell.
import {
  type ReactNode,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";

/** How long the pointer rests before the details join the name. */
const DETAIL_DELAY_MS = 450;

/**
 * Wraps a control (rendered as a `<span>` with `className`) and, while the
 * pointer is over it, shows `label` straight away — enough to tell two
 * look-alike icons apart — and `detail` once the pointer has rested. Drawn
 * in a portal above the control, so a row's overflow never clips it. Not
 * shown on touch or for keyboard focus: the control keeps its aria-label.
 */
export function HoverTip({
  label,
  detail,
  className,
  children,
}: {
  label: ReactNode;
  detail?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const anchor = useRef<HTMLSpanElement>(null);
  const [phase, setPhase] = useState<0 | 1 | 2>(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const enter = () => {
    setPhase(1);
    clearTimeout(timer.current);
    if (detail) timer.current = setTimeout(() => setPhase(2), DETAIL_DELAY_MS);
  };
  const leave = () => {
    clearTimeout(timer.current);
    setPhase(0);
  };

  return (
    <span
      ref={anchor}
      className={className}
      onPointerEnter={(e) => e.pointerType === "mouse" && enter()}
      onPointerLeave={leave}
      onPointerDown={leave}
    >
      {children}
      {phase > 0 && (
        <TipBox anchor={anchor}>
          <div className="hovertip__label">{label}</div>
          {phase === 2 && detail && <div className="hovertip__detail">{detail}</div>}
        </TipBox>
      )}
    </span>
  );
}

function TipBox({
  anchor,
  children,
}: {
  anchor: RefObject<HTMLSpanElement | null>;
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number }>();
  // Re-measured on every render: the details make the box taller.
  useLayoutEffect(() => {
    const a = anchor.current?.getBoundingClientRect();
    const b = box.current?.getBoundingClientRect();
    if (!a || !b) return;
    const left = Math.max(
      6,
      Math.min(a.left + a.width / 2 - b.width / 2, innerWidth - b.width - 6),
    );
    const above = a.top - b.height - 6;
    const top = above >= 6 ? above : a.bottom + 6;
    if (pos?.left !== left || pos?.top !== top) setPos({ left, top });
  });
  return createPortal(
    <div
      ref={box}
      className="hovertip"
      role="tooltip"
      style={pos ? { left: pos.left, top: pos.top } : { visibility: "hidden" }}
    >
      {children}
    </div>,
    document.body,
  );
}
