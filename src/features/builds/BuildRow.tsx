// A build's heading row over its searches, at rest and while being named.
import { useRef, useState } from "react";
import type { Build } from "@/domain/entities";
import { LinksBar } from "@/features/crafts/LinksBar";
import { IconEdit, IconPlus, IconX } from "@/ui/icons";
import { ConfirmButton } from "@/ui/inputs";
import { stalenessClass } from "@/ui/primitives";
import { CountInput, countReading, formatListings, TIER_COLUMNS } from "./TierRow";

export function BuildRow({
  build,
  count,
  onPatch,
  onAddTier,
  onEdit,
  onRemove,
}: {
  build: Build;
  /** How many searches sit under it. */
  count: number;
  onPatch: (p: Partial<Build>) => void;
  onAddTier: () => void;
  onEdit: () => void;
  onRemove: () => void;
}) {
  return (
    <tr className="tiers__group">
      <td colSpan={TIER_COLUMNS}>
        <span className="row row--between row--wrap">
          <span className="row row--wrap" style={{ gap: 8 }}>
            <span className="tiers__group-name">{build.name}</span>
            {build.characters && (
              <span
                className={`subtle ${stalenessClass(build.characters.at, 14)}`}
                title={`Characters playing it, read ${new Date(build.characters.at).toLocaleString()}`}
              >
                {formatListings(build.characters)} characters
              </span>
            )}
            <LinksBar
              kind="research"
              label=""
              links={build.links ?? []}
              onChange={(links) => onPatch({ links })}
              compact
            />
            {count === 0 && <span className="dim">no searches yet</span>}
          </span>
          <span className="row" style={{ gap: 2 }}>
            <button type="button" className="btn btn--ghost btn--sm" onClick={onAddTier}>
              <IconPlus /> Search
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--sm btn--icon"
              title="Rename build, update its character count"
              onClick={onEdit}
            >
              <IconEdit />
            </button>
            <ConfirmButton
              className="btn btn--ghost btn--sm btn--icon btn--danger"
              title="Remove this build — its searches stay, as the craft's own"
              confirmText="Remove?"
              onConfirm={onRemove}
            >
              <IconX />
            </ConfirmButton>
          </span>
        </span>
      </td>
    </tr>
  );
}

/**
 * Name → Tab → characters; Enter or leaving the row commits, Escape cancels.
 * An empty name removes the build; an empty count keeps the last reading.
 */
export function BuildEditRow({
  build,
  onDone,
  onCancel,
}: {
  build: Build;
  onDone: (name: string, p: Partial<Build>) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(build.name);
  const [characters, setCharacters] = useState("");
  // Escape unmounts the fields; a blur that follows must not commit.
  const cancelled = useRef(false);
  const done = () => {
    const reading = countReading(characters);
    onDone(name.trim(), reading ? { characters: reading } : {});
  };
  return (
    <tr className="tiers__group">
      <td colSpan={TIER_COLUMNS}>
        <span
          className="row"
          style={{ gap: 6 }}
          role="presentation"
          onBlur={(e) => {
            if (cancelled.current || e.currentTarget.contains(e.relatedTarget as Node)) return;
            done();
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              cancelled.current = true;
              done();
            }
            if (e.key === "Escape") {
              cancelled.current = true;
              onCancel();
            }
          }}
        >
          <input
            className="input input--sm"
            placeholder="Build name — e.g. “Armour/Evasion gloves”"
            value={name}
            // biome-ignore lint/a11y/noAutofocus: a new build is named right away
            autoFocus
            style={{ minWidth: 260 }}
            onChange={(e) => setName(e.target.value)}
          />
          <CountInput
            value={characters}
            onChange={setCharacters}
            placeholder={build.characters ? formatListings(build.characters) : "characters"}
            title="How many characters play it (poe.ninja)"
          />
        </span>
      </td>
    </tr>
  );
}
