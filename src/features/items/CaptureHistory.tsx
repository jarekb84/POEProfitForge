import { type ReactNode, useState } from "react";
import type { Item, ResultCapture } from "@/domain/entities";
import type { ParsedItem, ParsedModifier } from "@/domain/item-text/types";
import { AffixTag, relativeTime } from "@/ui/primitives";
import { diffModifiers } from "./diff";
import { ItemDetail } from "./ItemView";

/**
 * The item's story, oldest first: the base as bought, then one section per
 * capture showing only what that craft changed — a green + for every
 * modifier it added, a red − for every one it removed, a ~ for a re-rolled
 * value. The full capture is one click away on the section's key. The end
 * result is not here; it sits beside this, in full.
 *
 * Each section is diffed against the capture before it (or the base), so a
 * base-to-rare paste reads as "+4" lines and a later essence as "−1 +1".
 */
export function CaptureHistory({
  item,
  baseHeader,
}: {
  item: Item;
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
            <DeltaLine key={i} m={m} />
          ))
        )}
      </Section>
      {captures.map((c, i) => {
        const prev = captures[i - 1];
        const before = prev?.parsed ?? item.base;
        const d = diffModifiers(before, c.parsed);
        // Removed modifiers the previous grade had counted.
        const wanted = new Set(
          (prev?.grade?.matches ?? [])
            .filter((g) => g.landedAffix !== "implicit")
            .map((g) => before.modifiers[g.modifierIndex]),
        );
        const empty = d.added.length + d.removed.length + d.changed.length === 0;
        return (
          <Section
            key={c.capturedAt}
            keyLabel={String(i + 1)}
            title={`Capture ${i + 1} · ${new Date(c.capturedAt).toLocaleString()}`}
            header={<span className="dim">{relativeTime(c.capturedAt)}</span>}
            full={c.parsed}
          >
            {d.removed.map((m, j) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: static per paste
              <DeltaLine key={`r${j}`} m={m} sign="removed" wanted={wanted.has(m)} />
            ))}
            {d.added.map((m, j) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: static per paste
              <DeltaLine key={`a${j}`} m={m} sign="added" />
            ))}
            {d.changed.map((ch, j) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: static per paste
              <DeltaLine key={`c${j}`} m={ch.after} sign="changed" was={ch.before} />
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

function DeltaLine({
  m,
  sign,
  wanted,
  was,
}: {
  m: ParsedModifier;
  sign?: Sign;
  wanted?: boolean;
  was?: ParsedModifier;
}) {
  const text = (x: ParsedModifier) => x.lines.map((l) => l.text).join(" / ");
  return (
    <li>
      <span className={`hist__sign ${sign ? `hist__sign--${sign}` : ""}`} aria-hidden>
        {sign ? GLYPH[sign] : ""}
      </span>
      <span
        title={m.name ? `${m.name}${m.tags.length ? ` — ${m.tags.join(", ")}` : ""}` : undefined}
      >
        <AffixTag affix={m.affix} tier={m.tier} />
      </span>
      <span className={`mod ${sign === "removed" ? "hist__gone" : ""}`}>
        {text(m)}
        {wanted && (
          <b
            className="loss"
            style={{ marginLeft: 6, fontSize: 11 }}
            title="The grade had counted this one"
          >
            wanted
          </b>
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
      </span>
    </li>
  );
}
