import { type ReactNode, useState } from "react";
import type { Item, ResultCapture } from "@/domain/batch";
import type { GradeMatch, GradeResult } from "@/domain/grade";
import {
  type ParsedItem,
  type ParsedModifier,
  realModifiers,
  scaledValuesText,
} from "@/domain/item-text/types";
import { type GradeRules, gradeItem, rollPosition } from "@/features/grading/grade";
import { useGradingWeights } from "@/features/grading/weights.repo";
import { IconX } from "@/ui/icons";
import { ConfirmButton } from "@/ui/inputs";
import { AffixTag, SlotPill } from "@/ui/primitives";
import { relativeTime } from "@/ui/time";
import { diffCatalyst, diffModifiers, onlyQualityChanged, rollDirection } from "./diff";
import { ItemDetail, kindStyle, lineSlot } from "./ItemView";
import { CreditCells, EmptyCells, RollCell } from "./ModCells";

/**
 * The item's story, oldest first: the base as bought, then one section per
 * capture showing only what that craft changed — a green + for every
 * modifier it added, a red − for every one it removed, a ~ for a re-rolled
 * value or for catalyst quality landing on it. Both read the same way: the
 * line as it was, then an arrow to what it became (green up, red down). Every line carries its roll,
 * and every line the grade counted its build share and credit — signed by
 * what the capture did to the score, so "−33 … +21" reads at a glance. The
 * full capture is one click away on the section's key. The end result is
 * not here; it sits beside this, in full.
 *
 * Each section is diffed against the capture before it (or the base), so a
 * base-to-rare paste reads as "+4" lines and a later essence as "−1 +1".
 * With `onRemove`, each capture takes a hover × (two clicks): a paste that
 * landed on the wrong item comes out without taking the item with it.
 */
export function CaptureHistory({
  item,
  rules,
  baseHeader,
  onRemove,
}: {
  item: Item;
  /** To grade the base, which has no stored grade, so its wanted lines carry credit too. */
  rules?: GradeRules;
  /** Price cell, purchase date — whatever the caller wants above the base. */
  baseHeader?: ReactNode;
  /** Takes the capture made at this time out of the history. Absent: read-only. */
  onRemove?: (capturedAt: string) => void;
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
  // The base has no stored grade; it is graded on the fly against today's wish list.
  const weights = useGradingWeights();
  const baseGrade = rules ? gradeItem(rules, item.base, weights) : undefined;
  // What the grade counted, keyed by the modifier object the diff hands back.
  const matchesOn = (p: ParsedItem, g: GradeResult | undefined) => {
    const out = new Map<ParsedModifier, GradeMatch>();
    for (const m of g?.matches ?? []) {
      const mod = m.landedAffix === "implicit" ? undefined : p.modifiers[m.modifierIndex];
      if (mod) out.set(mod, m);
    }
    return out;
  };
  const baseMatches = matchesOn(item.base, baseGrade);
  const baseMods = realModifiers(item.base);
  return (
    <div className="hist">
      <Section
        keyLabel="base"
        title={`As bought ${new Date(item.acquiredAt).toLocaleString()}`}
        header={baseHeader}
        full={item.base}
        grade={baseGrade}
      >
        {baseMods.length === 0 ? (
          <li className="mod-list__note dim">no modifiers</li>
        ) : (
          baseMods.map((m, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: static per paste
            <DeltaLine key={i} m={m} match={baseMatches.get(m)} />
          ))
        )}
      </Section>
      {captures.map((c, i) => {
        const prev = captures[i - 1];
        const before = prev?.parsed ?? item.base;
        const d = diffModifiers(before, c.parsed);
        const q = diffCatalyst(before, c.parsed);
        const was = prev ? matchesOn(before, prev.grade) : baseMatches;
        const now = matchesOn(c.parsed, c.grade);
        const empty = !q && d.added.length + d.removed.length + d.changed.length === 0;
        return (
          <Section
            key={c.capturedAt}
            keyLabel={String(i + 1)}
            title={`Capture ${i + 1} · ${new Date(c.capturedAt).toLocaleString()}`}
            header={
              <>
                <span className="dim">{relativeTime(c.capturedAt)}</span>
                {onRemove && (
                  <ConfirmButton
                    className="btn btn--ghost btn--sm btn--icon btn--danger hist__remove"
                    title={
                      i === captures.length - 1
                        ? "Remove this capture: the one before it becomes the result again"
                        : "Remove this capture from the history"
                    }
                    confirmText="Remove capture?"
                    onConfirm={() => onRemove(c.capturedAt)}
                  >
                    <IconX />
                  </ConfirmButton>
                )}
              </>
            }
            full={c.parsed}
            grade={c.grade}
          >
            {q && <CatalystLine change={q} />}
            {d.removed.map((m, j) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: static per paste
              <DeltaLine key={`r${j}`} m={m} sign="removed" match={was.get(m)} />
            ))}
            {d.added.map((m, j) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: static per paste
              <DeltaLine key={`a${j}`} m={m} sign="added" match={now.get(m)} />
            ))}
            {d.changed.map((ch, j) => (
              <DeltaLine
                // biome-ignore lint/suspicious/noArrayIndexKey: static per paste
                key={`c${j}`}
                m={ch.after}
                sign="changed"
                match={now.get(ch.after)}
                before={was.get(ch.before)}
                was={onlyQualityChanged(ch.before, ch.after) ? undefined : ch.before}
              />
            ))}
            {empty && <li className="mod-list__note dim">no modifier changes</li>}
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
  grade,
  children,
}: {
  keyLabel: string;
  title: string;
  header?: ReactNode;
  /** The capture as pasted; shown in full when the key is clicked. */
  full: ParsedItem;
  grade?: GradeResult;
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
            <ItemDetail item={full} grade={grade} />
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
  match,
  before,
  was,
}: {
  m: ParsedModifier;
  sign?: Sign;
  /** The grade's match for this line (of this capture, or the one before for a removal). */
  match?: GradeMatch;
  /** Changed roll: the match it had before, so the credit can show what the re-roll did. */
  before?: GradeMatch;
  /** Changed roll: what it was. Absent for a pure catalyst change. */
  was?: ParsedModifier;
}) {
  const text = (x: ParsedModifier) => x.lines.map((l) => l.text).join(" / ");
  const style = kindStyle(m);
  const delta = sign === "changed" ? (match?.credit ?? 0) - (before?.credit ?? 0) : sign;
  return (
    <li>
      <SignGlyph sign={sign} />
      <span
        title={m.name ? `${m.name}${m.tags.length ? ` — ${m.tags.join(", ")}` : ""}` : undefined}
      >
        <AffixTag affix={lineSlot(m, "explicit")} tier={m.tier} />
      </span>
      <RollCell roll={rollPosition(m)} />
      <span
        className={`${style.className} ${sign === "removed" ? "hist__gone" : ""}`}
        title={style.title}
      >
        {text(was ?? m)}
        {style.note && <span className="dim">{style.note}</span>}
        {sign === "changed" && !was && m.increasedPct !== undefined && (
          <span
            className="gain"
            style={{ marginLeft: 6 }}
            title={`Shown in-game with +${m.increasedPct}% catalyst quality`}
          >
            → {m.lines.map((l) => scaledValuesText(l, m.increasedPct as number)).join(" / ")}
          </span>
        )}
        {was && <RerollArrow before={was} after={m} />}
      </span>
      <CreditCells match={match} delta={delta} />
    </li>
  );
}

const DIRECTION_TONE = { 1: "gain", [-1]: "loss", 0: "" } as const;

/** A re-roll after the line as it was: "→ +174", green when it rose, red when it fell. */
function RerollArrow({ before, after }: { before: ParsedModifier; after: ParsedModifier }) {
  const values = (x: ParsedModifier) => x.lines.map((l) => scaledValuesText(l, 0)).join(" / ");
  const text = (x: ParsedModifier) => x.lines.map((l) => l.text).join(" / ");
  return (
    <span
      className={DIRECTION_TONE[rollDirection(before, after)]}
      style={{ marginLeft: 6 }}
      title={`Re-rolled: ${text(before)} → ${text(after)}`}
    >
      → {values(after)}
    </span>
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
      <span />
      <span className={`gain ${change.kind === "removed" ? "hist__gone" : ""}`}>
        +{now.pct}% {now.scope}
        {change.kind === "changed" && (
          <span className="dim" style={{ marginLeft: 6, fontSize: 11 }}>
            was +{change.before.pct}% {change.before.scope}
          </span>
        )}
      </span>
      <EmptyCells />
    </li>
  );
}
