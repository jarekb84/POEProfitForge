// A modifier's class (premium, good, filler, trash) as a letter, and the picker that sets it.
import type { EffectiveClass, ModifierClass } from "@/domain/craft";
import { MODIFIER_CLASSES } from "@/domain/craft";
import type { GradeMatch } from "@/domain/grade";

/** One letter per class, coloured; the vocabulary the pill and the picker share. */
const CLASS_LETTER: Record<EffectiveClass, string> = {
  premium: "P",
  good: "G",
  okay: "O",
  filler: "F",
  trash: "T",
};

const CLASS_TITLE: Record<EffectiveClass, string> = {
  premium: "Premium — what you go out of your way for; several together make the item",
  good: "Good — many builds use it; worth having at T1/T2",
  okay: "Okay — a good modifier that landed T3/T4",
  filler: "Filler — attributes, low tiers; a sixth relevant modifier still lifts the item",
  trash: "Trash — adds nothing; anything not on the list",
};

/** "P", "G", … in the class colour, with the class as the hover text. */
export function ClassMark({
  cls,
  count,
  title,
}: {
  cls: EffectiveClass;
  count?: number;
  title?: string;
}) {
  return (
    <span className={`cls--${cls} num`} title={title ?? CLASS_TITLE[cls]}>
      {CLASS_LETTER[cls]}
      {count}
    </span>
  );
}

/**
 * The four configured classes as one segmented control, ladder order,
 * game colours: position and colour both read. One click sets.
 */
export function ClassPicker({
  value,
  onChange,
  size,
  title,
}: {
  value: ModifierClass | undefined;
  onChange: (cls: ModifierClass) => void;
  size?: "xs";
  title?: string;
}) {
  return (
    <span className={`class-picker ${size ? `class-picker--${size}` : ""}`} title={title}>
      {MODIFIER_CLASSES.map((c) => (
        <button
          key={c}
          type="button"
          className={`class-picker__cell ${value === c ? `cls--${c}` : ""}`}
          aria-pressed={value === c}
          title={CLASS_TITLE[c]}
          onClick={(e) => {
            e.stopPropagation();
            onChange(c);
          }}
        >
          {CLASS_LETTER[c]}
        </button>
      ))}
    </span>
  );
}

/** "P → G" when the tier walked the class down; just the letter otherwise. */
export function ClassCell({ m }: { m: GradeMatch }) {
  if (!m.class) return null;
  return (
    <span className="row" style={{ gap: 3 }}>
      <ClassMark cls={m.class} title={`Configured: ${m.class}`} />
      {m.effectiveClass !== m.class && (
        <>
          <span className="dim">→</span>
          <ClassMark cls={m.effectiveClass} title={`Landed as: ${m.effectiveClass} (by tier)`} />
        </>
      )}
    </span>
  );
}
