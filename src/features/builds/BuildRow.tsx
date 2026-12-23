// A build's heading row over its searches, at rest and while being named.
import { useRef, useState } from "react";
import { href } from "@/app/router";
import type { Build, Variant } from "@/domain/craft";
import { LinksBar } from "@/features/crafts/LinksBar";
import { IconArrowRight, IconEdit, IconPlus, IconX } from "@/ui/icons";
import { ConfirmButton } from "@/ui/inputs";
import { shortDate, stalenessClass } from "@/ui/time";
import { BuildModifiersButton } from "./BuildModifiersButton";
import { CountInput, countReading, formatListings, TIER_COLUMNS } from "./searchReading";

export function BuildRow({
  build,
  craftId,
  count,
  variants,
  onPatch,
  onAddTier,
  onAddVariant,
  onEdit,
  onRemove,
  weightsOpen,
  onToggleWeights,
}: {
  build: Build;
  craftId: string;
  /** How many searches sit under it. */
  count: number;
  /** The variants bound to it. */
  variants: Variant[];
  onPatch: (p: Partial<Build>) => void;
  onAddTier: () => void;
  onAddVariant: () => void;
  onEdit: () => void;
  onRemove: () => void;
  weightsOpen: boolean;
  onToggleWeights: () => void;
}) {
  return (
    <tr className="tiers__group">
      <td colSpan={TIER_COLUMNS}>
        <span className="row row--between row--wrap">
          <span className="row row--wrap" style={{ gap: 8 }}>
            <button
              type="button"
              className="tiers__group-name tiers__group-name--edit"
              title="Rename build, update its character count, reorder its searches"
              onClick={onEdit}
            >
              {build.name}
              <IconEdit width={12} height={12} className="tiers__group-pencil" />
            </button>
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
            {variants.map((v) => (
              <a
                key={v.id}
                className="subtle"
                href={href({ view: "craft", craftId, tab: "variants", focus: v.id })}
                title="The variant crafting for this build"
              >
                <IconArrowRight width={12} height={12} /> {v.name}
              </a>
            ))}
          </span>
          <span className="row" style={{ gap: 2 }}>
            <button type="button" className="btn btn--ghost btn--sm" onClick={onAddTier}>
              <IconPlus /> Search
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={onAddVariant}
              title="A variant crafting for this build — a copy of the general plan, with this build's base search"
            >
              <IconPlus /> Variant
            </button>
            <BuildModifiersButton craftId={craftId} build={build} />
            <button
              type="button"
              className={`btn btn--sm ${weightsOpen ? "" : "btn--ghost"}`}
              aria-expanded={weightsOpen}
              onClick={onToggleWeights}
              title={
                build.weights
                  ? `What each modifier is worth to this build, from ${shortDate(build.weights.at)}, and the prices read with it`
                  : "Paste a weighted trade link: items are then scored and priced for this build"
              }
            >
              {!build.weights && <IconPlus />} Weights
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--sm btn--icon"
              title="Rename build, update its character count, reorder its searches"
              onClick={onEdit}
            >
              <IconEdit />
            </button>
            <ConfirmButton
              className="btn btn--ghost btn--sm btn--icon btn--danger"
              title={`Remove this build — its searches stay, as the craft's own; its variants craft for every build${build.desiredMods ? "; its own wish list goes" : ""}${build.weights ? "; its weights and price readings go" : ""}`}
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
 * Name → Tab → characters; Enter, Done or leaving the row commits, Escape cancels.
 * An empty name removes the build; an empty count keeps the last reading.
 */
export function BuildEditRow({
  build,
  keepOpen,
  onDone,
  onCancel,
}: {
  build: Build;
  /** Its searches can be reordered meanwhile: only Done, Enter, Cancel or Escape end the edit. */
  keepOpen: boolean;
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
            if (keepOpen || cancelled.current || e.currentTarget.contains(e.relatedTarget as Node))
              return;
            done();
          }}
          onKeyDown={(e) => {
            if ((e.target as HTMLElement).tagName !== "INPUT") return;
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
          {keepOpen && (
            <>
              <button type="button" className="btn btn--sm btn--primary" onClick={done}>
                Done
              </button>
              <button type="button" className="btn btn--ghost btn--sm" onClick={onCancel}>
                Cancel
              </button>
              <span className="dim">drag the searches to reorder them</span>
            </>
          )}
        </span>
      </td>
    </tr>
  );
}
