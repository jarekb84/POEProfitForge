import { type CSSProperties, type ReactNode, useEffect, useState } from "react";
import { type CurrencyName, currencyAbbrev } from "@/domain/money";
import { LensBadge } from "@/features/league/LeagueLens";
import { knowledge } from "@/knowledge";
import { IconChevron } from "./icons";

/* ------------------------------ knowledge ------------------------------ */

let knowledgeReady = knowledge.isLoaded;
const listeners = new Set<() => void>();
export function ensureKnowledge(): void {
  if (knowledgeReady) return;
  knowledge.load().then(() => {
    knowledgeReady = true;
    for (const l of listeners) l();
  });
}

/** True once the vendored item/modifier data is available; triggers the load. */
export function useKnowledge(): boolean {
  const [, bump] = useState(0);
  useEffect(() => {
    const l = () => bump((n) => n + 1);
    listeners.add(l);
    ensureKnowledge();
    return () => {
      listeners.delete(l);
    };
  }, []);
  return knowledgeReady;
}

/* ------------------------------ containers ------------------------------ */

export function Panel({
  title,
  right,
  flourish,
  children,
  className,
}: {
  title?: ReactNode;
  right?: ReactNode;
  flourish?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`panel ${flourish ? "panel--flourish" : ""} ${className ?? ""}`}>
      {(title || right) && (
        <div className="row row--between mb">
          {title ? <h2 className="heading heading--lg">{title}</h2> : <span />}
          {right}
        </div>
      )}
      {children}
    </section>
  );
}

/** Page heading. Carries the lens badge so no page can show another league's data unlabelled. */
export function PageTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="row row--between mb" style={{ marginBottom: 18 }}>
      <span className="row" style={{ gap: 10 }}>
        <h1 className="heading heading--xl">{children}</h1>
        <LensBadge />
      </span>
      {right}
    </div>
  );
}

/** Heading over one league's group when the lens shows every league. */
export function LeagueHeading({ league, children }: { league: string; children?: ReactNode }) {
  return (
    <div className="league-heading">
      <span>{league}</span>
      {children}
    </div>
  );
}

export function SectionHeading({ children }: { children: ReactNode }) {
  return (
    <h3 className="heading heading--md heading--center" style={{ margin: "14px 0 10px" }}>
      <span className="heading__ornament">✦</span>
      {children}
      <span className="heading__ornament">✦</span>
    </h3>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <div className="heading heading--md">{title}</div>
      {children && <div>{children}</div>}
    </div>
  );
}

/* ------------------------------ currency ------------------------------ */

export function CurrencyIcon({
  currency,
  size = 20,
  title,
}: {
  currency: CurrencyName;
  size?: number;
  title?: string;
}) {
  const ready = useKnowledge();
  const icon = ready ? knowledge.currencyIcon(currency) : undefined;
  const label = title ?? currency;
  if (icon) {
    return (
      <img
        className="currency-icon"
        src={icon}
        alt={currency}
        title={label}
        width={size}
        height={size}
        style={{ width: size, height: size }}
        loading="lazy"
      />
    );
  }
  return (
    <span
      className="currency-icon currency-icon--placeholder"
      title={label}
      style={{ width: size, height: size }}
    >
      {currencyAbbrev(currency).slice(0, 3)}
    </span>
  );
}

/** Small ⓘ that explains a column or panel on hover. Visible, unlike a bare `title`. */
export function InfoTip({ text }: { text: string }) {
  return (
    <span className="infotip" title={text} aria-label={text} role="img">
      i
    </span>
  );
}

/* ------------------------------ pills ------------------------------ */

export function Pill({
  tone = "default",
  children,
  title,
  size,
}: {
  tone?:
    | "default"
    | "gain"
    | "loss"
    | "gold"
    | "warn"
    | "muted"
    | "prefix"
    | "suffix"
    | "implicit"
    | "rune"
    | "quality"
    | "prime";
  children: ReactNode;
  title?: string;
  size?: "xs";
}) {
  return (
    <span
      className={`pill ${tone !== "default" ? `pill--${tone}` : ""} ${size ? `pill--${size}` : ""}`}
      title={title}
    >
      {children}
    </span>
  );
}
/** Where a line sits on the item: an affix slot, the implicit, a socketed rune, or catalyst quality. */
export type LineSlot = "prefix" | "suffix" | "implicit" | "rune" | "quality";
const SLOT_LETTER: Record<LineSlot, string> = {
  prefix: "P",
  suffix: "S",
  implicit: "I",
  rune: "R",
  quality: "Q",
};
const SLOT_TITLE: Record<LineSlot, string> = {
  prefix: "Prefix",
  suffix: "Suffix",
  implicit: "Implicit",
  rune: "Socketed rune",
  quality: "Catalyst quality",
};

/** "P" / "S" / "I" / "R" / "Q" badge in the slot's colour. */
export function SlotPill({ slot }: { slot: LineSlot }) {
  return (
    <Pill tone={slot} size="xs" title={SLOT_TITLE[slot]}>
      {SLOT_LETTER[slot]}
    </Pill>
  );
}

/** Slot badge followed by "T2" with a space. */
export function AffixTag({ affix, tier }: { affix?: LineSlot; tier?: number }) {
  return (
    <span className="affix-tag">
      {affix && <SlotPill slot={affix} />}
      {tier !== undefined && <span className="tier">T{tier}</span>}
    </span>
  );
}

/* ------------------------------ list rows ------------------------------ */

/**
 * One row of a list. `onToggle` makes it expandable (chevron + `detail`);
 * `onActivate` makes the whole row a click target without a chevron (used
 * where the row *is* the link, e.g. the crafts list). Actions on the right
 * never trigger either.
 */
/**
 * Controls inside a clickable row (a price cell, material buttons, links):
 * their clicks and keys stay here instead of toggling the row.
 */
export function Island({
  as: Tag = "span",
  className,
  style,
  children,
}: {
  as?: "span" | "div";
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  return (
    <Tag
      className={className}
      style={style}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
      role="presentation"
    >
      {children}
    </Tag>
  );
}

export function ListRow({
  open,
  onToggle,
  onActivate,
  children,
  detail,
  actions,
  alwaysShowActions,
  id,
  className,
}: {
  open?: boolean;
  onToggle?: () => void;
  onActivate?: () => void;
  children: ReactNode;
  detail?: ReactNode;
  actions?: ReactNode;
  alwaysShowActions?: boolean;
  id?: string;
  className?: string;
}) {
  const expandable = onToggle !== undefined;
  const click = onToggle ?? onActivate;
  return (
    <div className={`lrow ${open ? "lrow--open" : ""} ${className ?? ""}`} id={id}>
      <div
        className={`lrow__main ${click ? "lrow__main--clickable" : ""}`}
        onClick={click}
        onKeyDown={
          click
            ? (e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  click();
                }
              }
            : undefined
        }
        role={click ? "button" : undefined}
        tabIndex={click ? 0 : undefined}
      >
        {expandable && <IconChevron className="lrow__chev" />}
        {children}
        {actions && (
          <Island
            as="div"
            className={`lrow__actions ${alwaysShowActions ? "lrow__actions--always" : ""}`}
          >
            {actions}
          </Island>
        )}
      </div>
      {open && detail && <div className="lrow__detail">{detail}</div>}
    </div>
  );
}

/* ------------------------------ tabs ------------------------------ */

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: Array<{ id: T; label: string; count?: number }>;
  value: T;
  onChange: (t: T) => void;
}) {
  return (
    <div className="tabs">
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          className={`tab ${t.id === value ? "tab--active" : ""}`}
          onClick={() => onChange(t.id)}
        >
          {t.label}
          {t.count !== undefined && <span className="tab__count">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------ time ------------------------------ */

export function relativeTime(iso: string | undefined, now = Date.now()): string {
  if (!iso) return "never";
  const ms = now - new Date(iso).getTime();
  const m = Math.round(ms / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h}h ago`;
  const d = Math.round(h / 24);
  return `${d}d ago`;
}

/** Age in whole days; used to decide whether an observation is stale. */
export function ageDays(iso: string | undefined, now = Date.now()): number | undefined {
  if (!iso) return undefined;
  return (now - new Date(iso).getTime()) / 86400000;
}

export function stalenessClass(iso: string | undefined, staleAfterDays = 3): string {
  const d = ageDays(iso);
  if (d === undefined) return "dim";
  if (d > staleAfterDays * 2) return "loss";
  if (d > staleAfterDays) return "stale";
  return "fresh";
}

export function shortDate(iso: string | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
