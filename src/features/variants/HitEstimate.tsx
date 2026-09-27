// A variant's hit estimate, editable wherever it is shown: chance, what a hit is, the simulation behind it.
import { useMemo, useState } from "react";
import type { Variant } from "@/domain/entities";
import { IconCopy, IconExternal, IconPlus } from "@/ui/icons";
import { ConfirmButton, InlineText, NumberField } from "@/ui/inputs";
import { useToast } from "@/ui/toast";
import { CRAFT_OF_EXILE_URL, describeSimulation, simulationLabel } from "./simulation";
import { updateHit } from "./variant.repo";

/** The chance as a percentage; empty, 0 or 100 clears it (every attempt counts). */
export function HitChanceInput({ variant }: { variant: Variant }) {
  const chance = variant.hit?.chance;
  return (
    <NumberField
      value={chance === undefined ? undefined : Math.round(chance * 1000) / 10}
      min={0}
      width={56}
      placeholder="100"
      title="How often one attempt lands the target (a Craft of Exile estimate). Empty = every attempt counts."
      suffix={<span className="dim">%</span>}
      onCommit={(pct) =>
        updateHit(variant.id, {
          chance: pct !== undefined && pct > 0 && pct < 100 ? pct / 100 : undefined,
        })
      }
    />
  );
}

/** What counts as a hit, in the user's words: "30% MS + 4 good affixes". */
export function HitTarget({ variant }: { variant: Variant }) {
  return (
    <InlineText
      value={variant.hit?.target ?? ""}
      allowEmpty
      className="hit-target"
      placeholder="What's a hit? e.g. 30% MS + 4 good affixes"
      title="What the chance is a chance of — shown next to it wherever it is. Click to edit."
      onCommit={(target) => updateHit(variant.id, { target: target || undefined })}
    />
  );
}

/**
 * The Craft of Exile simulation behind the chance: "+ Simulation" pastes an
 * export in; once there, one click copies it back out verbatim to re-run or
 * tweak, "Update" pastes the new version over it, "View" shows it read-only.
 */
export function SimulationButtons({ variant }: { variant: Variant }) {
  const sim = variant.hit?.simulation;
  const [open, setOpen] = useState<"paste" | "view">();
  const toast = useToast();
  const summary = useMemo(() => (sim ? describeSimulation(sim) : undefined), [sim]);
  const about = summary ? simulationLabel(summary) : "not JSON — Craft of Exile won't import it";

  const save = async (text: string) => {
    const t = text.trim();
    if (!t) return;
    await updateHit(variant.id, { simulation: t, simulationAt: new Date().toISOString() });
    setOpen(undefined);
    toast.notify(describeSimulation(t) ? "Simulation saved." : "Saved — but it isn't JSON.");
  };
  const copy = async () => {
    if (!sim) return;
    try {
      await navigator.clipboard.writeText(sim);
      toast.notify("Simulation copied — import it in Craft of Exile.");
    } catch {
      toast.error("Couldn't copy — open View and copy it by hand.");
    }
  };

  return (
    <span className="row sim" style={{ gap: 2 }}>
      {sim ? (
        <>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={copy}
            title={`Copy the simulation, to import into Craft of Exile — ${about}`}
          >
            <IconCopy /> Copy simulation
          </button>
          {!summary && <span className="warn">not JSON</span>}
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => setOpen(open === "paste" ? undefined : "paste")}
            title="Paste a newer export over it"
          >
            Update
          </button>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => setOpen(open === "view" ? undefined : "view")}
            title="Show the export, read-only"
          >
            View
          </button>
        </>
      ) : (
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          onClick={() => setOpen(open === "paste" ? undefined : "paste")}
          title="Paste a Craft of Exile simulation export: kept with this chance, copied back out when you want to re-run it"
        >
          <IconPlus /> Simulation
        </button>
      )}
      <a
        className="btn btn--ghost btn--sm btn--icon"
        href={CRAFT_OF_EXILE_URL}
        target="_blank"
        rel="noreferrer"
        title="Open Craft of Exile"
      >
        <IconExternal />
      </a>
      {open === "paste" && <PasteBox onSave={save} onClose={() => setOpen(undefined)} />}
      {open === "view" && sim && (
        <div className="popover sim__pop">
          <div className="row row--between" style={{ marginBottom: 6 }}>
            <span className="subtle">{about}</span>
            <span className="row" style={{ gap: 2 }}>
              <ConfirmButton
                title="Remove the simulation (the chance stays)"
                confirmText="Remove?"
                onConfirm={() => {
                  updateHit(variant.id, { simulation: undefined, simulationAt: undefined });
                  setOpen(undefined);
                }}
              >
                Remove
              </ConfirmButton>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => setOpen(undefined)}
              >
                Close
              </button>
            </span>
          </div>
          <pre className="sim__raw">{sim}</pre>
        </div>
      )}
    </span>
  );
}

/** Ctrl+V saves at once; typed text saves on Ctrl+Enter; Escape or leaving empty closes. */
function PasteBox({ onSave, onClose }: { onSave: (text: string) => void; onClose: () => void }) {
  const [text, setText] = useState("");
  return (
    <div className="popover sim__pop">
      <textarea
        className="input sim__paste"
        placeholder="Paste the Craft of Exile export (Ctrl+V)"
        value={text}
        rows={5}
        // biome-ignore lint/a11y/noAutofocus: opened to paste into right away
        autoFocus
        onChange={(e) => setText(e.target.value)}
        onPaste={(e) => {
          const pasted = e.clipboardData.getData("text/plain");
          if (!pasted.trim() || text.trim()) return;
          e.preventDefault();
          onSave(pasted);
        }}
        onBlur={() => {
          if (!text.trim()) onClose();
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") onClose();
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) onSave(text);
        }}
      />
    </div>
  );
}
