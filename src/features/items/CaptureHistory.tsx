import { type ReactNode, useState } from "react";
import type { Craft, GradeResult, Item, ResultCapture } from "@/domain/entities";
import { type ParsedItem, type ParsedModifier, scaledValuesText } from "@/domain/item-text/types";
import { gradeItem } from "@/features/grading/grade";
import { AffixTag, relativeTime, SlotPill } from "@/ui/primitives";
import { diffCatalyst, diffModifiers, onlyQualityChanged } from "./diff";
import { ItemDetail, kindNote, lineSlot } from "./ItemView";

/**
 * The item's story, oldest first: the base as bought, then one section per
 * capture showing only what that craft changed — a green + for every
 * modifier it added, a red − for every one it removed, a ~ for a re-rolled
 * value or for catalyst quality landing on it. Every line the craft is
 * chasing says "wanted", so "−1 wanted, +1 wanted" reads at a glance. The
 * full capture is one click away on the section's key. The end result is
 * not here; it sits beside this, in full.
 *
 * Each section is diffed against the capture before it (or the base), so a
 * base-to-rare paste reads as "+4" lines and a later essence as "−1 +1".
 */
export function CaptureHistory({
  item,
  craft,
  baseHeader,
}: {
  item: Item;
  /** For the "wanted" flags on the base, which has no stored grade. */
  craft?: Craft;
  /** Price cell, purchase date — whatever the caller wants above the base. */
  baseHeader?: ReactNode;
}) {
  const captures: ResultCapture[] = [
    ...(item.resultHistory ?? []),
    ...(item.result
      ? [
          {
            parsed: item.result,
            capturedAt: item.resultCapturedAt ?? item.updatedAt,
            grade: item.grade,
          },
        ]
      : []),
  ];
  // Modifiers a grade counted, per capture; the base is graded on the fly.
  const wantedOn = (p: ParsedItem, grade: GradeResult | undefined): Set<ParsedModifier> => {
    const g = grade ?? (craft ? gradeItem(craft, p) : undefined);
    return new Set(
      (g?.matches ?? [])
        .filter((m) => m.landedAffix !== "implicit")
        .map((m) => p.modifiers[m.modifierIndex])
        .filter((m): m is ParsedModifier => m !== undefined),
    );
  };
  const baseWanted = wantedOn(item.base, undefined);
  return (
    <div className="hist">
      <Section
        keyLabel="base"
        title={`As bought ${new Date(item.acquiredAt).toLocaleString()}`}
        header={baseHeader}
        full={item.base}
      >
        {item.base.modifiers.length === 0 ? (
          <li className="dim">no modifiers</li>
        ) : (
          item.base.modifiers.map((m, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: static per paste
            <DeltaLine key={i} m={m} wanted={baseWanted.has(m)} />
          ))
        )}
      </Section>
      {captures.map((c, i) => {
        const prev = captures[i - 1];
        const before = prev?.parsed ?? item.base;
        const d = diffModifiers(before, c.parsed);
        const q = diffCatalyst(before, c.parsed);
        const wasWanted = prev ? wantedOn(before, prev.grade) : baseWanted;
        const nowWanted = wantedOn(c.parsed, c.grade);
        const empty = !q && d.added.length + d.removed.length + d.changed.length === 0;
        return (
          <Section
            key={c.capturedAt}
            keyLabel={String(i + 1)}
            title={`Capture ${i + 1} · ${new Date(c.capturedAt).toLocaleString()}`}
            header={<span className="dim">{relativeTime(c.capturedAt)}</span>}
            full={c.parsed}
          >
            {q && <CatalystLine change={q} />}
            {d.removed.map((m, j) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: static per paste
              <DeltaLine key={`r${j}`} m={m} sign="removed" wanted={wasWanted.has(m)} />
            ))}
            {d.added.map((m, j) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: static per paste
              <DeltaLine key={`a${j}`} m={m} sign="added" wanted={nowWanted.has(m)} />
            ))}
            {d.changed.map((ch, j) => (
              <DeltaLine
                // biome-ignore lint/suspicious/noArrayIndexKey: static per paste
                key={`c${j}`}
                m={ch.after}
                sign="changed"
                wanted={nowWanted.has(ch.after)}
                was={onlyQualityChanged(ch.before, ch.after) ? undefined : ch.before}
              />
            ))}
            {empty && <li className="dim">no modifier changes</li>}
          </Section>
        );
      })}
    </div>
  );
}

/** One row of the history: the key on the left, the changed lines on the right. */
function Section({
  keyLabel,
  title,
  header,
  full,
  children,
}: {
  keyLabel: string;
  title: string;
  header?: ReactNode;
  /** The capture as pasted; shown in full when the key is clicked. */
  full: ParsedItem;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="hist__sec">
      <button
        type="button"
        className={`hist__key btn btn--sm ${open ? "" : "btn--ghost"}`}
        onClick={() => setOpen((o) => !o)}
        title={`${title} — click to ${open ? "hide" : "show"} the whole capture`}
      >
        {keyLabel}
      </button>
      <div className="hist__body">
        {header && (
          <div className="row" style={{ gap: 8, fontSize: 12 }}>
            {header}
          </div>
        )}
        <ul className="mod-list">{children}</ul>
        {open && (
          <div className="inset" style={{ padding: 8 }}>
            <ItemDetail item={full} />
          </div>
        )}
      </div>
    </div>
  );
}

type Sign = "added" | "removed" | "changed";
const GLYPH: Record<Sign, string> = { added: "+", removed: "−", changed: "~" };

function SignGlyph({ sign }: { sign?: Sign }) {
  return (
    <span className={`hist__sign ${sign ? `hist__sign--${sign}` : ""}`} aria-hidden>
      {sign ? GLYPH[sign] : ""}
    </span>
  );
}

function DeltaLine({
  m,
  sign,
  wanted,
  was,
}: {
  m: ParsedModifier;
  sign?: Sign;
  /** The grade (of this capture, or the one before for a removal) counted it. */
  wanted?: boolean;
  /** Changed roll: what it was. Absent for a pure catalyst change. */
  was?: ParsedModifier;
}) {
  const text = (x: ParsedModifier) => x.lines.map((l) => l.text).join(" / ");
  const note = kindNote(m);
  return (
    <li>
      <SignGlyph sign={sign} />
      <span
        title={m.name ? `${m.name}${m.tags.length ? ` — ${m.tags.join(", ")}` : ""}` : undefined}
      >
        <AffixTag affix={lineSlot(m, "explicit")} tier={m.tier} />
      </span>
      <span className={`mod ${sign === "removed" ? "hist__gone" : ""}`}>
        {text(m)}
        {note && <span className="dim">{note}</span>}
        {sign === "changed" && !was && m.increasedPct !== undefined && (
          <span
            className="gain"
            style={{ marginLeft: 6 }}
            title={`Shown in-game with +${m.increasedPct}% catalyst quality`}
          >
            → {m.lines.map((l) => scaledValuesText(l, m.increasedPct as number)).join(" / ")}
          </span>
        )}
        {was && (
          <span
            className="dim"
            style={{ marginLeft: 6, fontSize: 11 }}
            title="Roll before this capture"
          >
            was {text(was)}
          </span>
        )}
        {wanted && (
          <b
            className={sign === "removed" ? "loss" : "gain"}
            style={{ marginLeft: 6, fontSize: 11 }}
            title={
              sign === "removed"
                ? "The grade had counted this one"
                : "A modifier this craft is chasing"
            }
          >
            wanted
          </b>
        )}
      </span>
    </li>
  );
}

/** Catalyst quality arriving, leaving or changing — the line above the modifiers it scales. */
function CatalystLine({ change }: { change: NonNullable<ReturnType<typeof diffCatalyst>> }) {
  const sign: Sign = change.kind;
  const now = change.kind === "removed" ? change.before : change.after;
  return (
    <li>
      <SignGlyph sign={sign} />
      <span className="affix-tag">
        <SlotPill slot="quality" />
      </span>
      <span className={`gain ${change.kind === "removed" ? "hist__gone" : ""}`}>
        +{now.pct}% {now.scope}
        {change.kind === "changed" && (
          <span className="dim" style={{ marginLeft: 6, fontSize: 11 }}>
            was +{change.before.pct}% {change.before.scope}
          </span>
        )}
      </span>
    </li>
  );
}
