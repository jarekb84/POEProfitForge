// One wish list, editable: the table, the add box, seeding — and, among several, a heading that folds it.
import { useRef, useState } from "react";
import { newId } from "@/db/ids";
import type { Item } from "@/domain/batch";
import type { DesiredModifier, RefLink, Variant } from "@/domain/craft";
import { toTemplate } from "@/domain/item-text/parse";
import { LinksBar } from "@/features/crafts/LinksBar";
import { knowledge } from "@/knowledge";
import { useKnowledge } from "@/knowledge/ready";
import { Autocomplete } from "@/ui/autocomplete";
import { IconChevron, IconRefresh, IconX } from "@/ui/icons";
import { ConfirmButton } from "@/ui/inputs";
import { Empty, Panel } from "@/ui/primitives";
import { DesiredModsTable, guessAffix } from "./DesiredModsTable";
import type { WishList } from "./rules";
import { SeedFromBase } from "./SeedFromBase";
import { saveWishList } from "./wishlist.repo";

export function WishListPanel({
  craftId,
  list,
  items,
  staleCount,
  onRegrade,
  usedBy,
  links,
  onLinks,
  folding,
  onDrop,
}: {
  craftId: string;
  list: WishList;
  /** Items graded by this list, to seed from. */
  items: Item[];
  /** Items graded by this list under older rules. */
  staleCount: number;
  onRegrade: () => void;
  /** Variants whose items this list grades — shown once there are several lists. */
  usedBy: Variant[];
  /** Research links: the craft's for its list, the build's for a build's. */
  links: RefLink[];
  onLinks: (links: RefLink[]) => void;
  /** Present when there are several lists: the heading folds this one. */
  folding?: { open: boolean; onToggle: () => void };
  /** A build's list only: go back to grading with the craft's. */
  onDrop?: () => void;
}) {
  const ready = useKnowledge();
  const mods = list.desiredMods;
  const setMods = (desiredMods: DesiredModifier[]) =>
    saveWishList(craftId, list.buildId, desiredMods);
  // Keyboard flow: pick a modifier → focus lands on its Build % → Tab returns here.
  const addBox = useRef<HTMLInputElement>(null);
  const [focusId, setFocusId] = useState<string>();

  const addMod = (template: string, statRef?: string) => {
    if (mods.some((m) => m.template === template)) return;
    const id = newId();
    setFocusId(id);
    setMods([...mods, { id, template, statRef, affix: guessAffix(template), class: "good" }]);
  };
  const patchMod = (id: string, patch: Partial<DesiredModifier>) =>
    setMods(mods.map((m) => (m.id === id ? { ...m, ...patch } : m)));

  const open = folding?.open ?? true;
  const title = folding ? (
    <button type="button" className="panel-toggle" aria-expanded={open} onClick={folding.onToggle}>
      <IconChevron /> Desired modifiers — {list.name}
    </button>
  ) : (
    "Desired modifiers"
  );

  return (
    <Panel
      flourish
      title={title}
      right={
        <div className="row">
          <LinksBar kind="research" links={links} onChange={onLinks} />
          {staleCount > 0 && (
            <button
              type="button"
              className="btn btn--sm btn--primary"
              onClick={onRegrade}
              title="Rules changed since these were graded. Sold items keep the grade they sold with."
            >
              <IconRefresh /> Re-grade {staleCount}
            </button>
          )}
          {onDrop && (
            <ConfirmButton
              className="btn btn--ghost btn--sm btn--icon btn--danger"
              title={`Drop ${list.name}'s own list — its variants grade with the craft's again`}
              confirmText="Drop list?"
              onConfirm={onDrop}
            >
              <IconX />
            </ConfirmButton>
          )}
        </div>
      }
    >
      {folding && (
        <div className="subtle mb" style={{ fontSize: 12.5, marginTop: -6 }}>
          {mods.length} modifier{mods.length === 1 ? "" : "s"} · grades{" "}
          {usedBy.length > 0 ? usedBy.map((v) => v.name).join(", ") : "no variant yet"}
        </div>
      )}
      {open && (
        <>
          {mods.length === 0 && (
            <Empty title="What makes this craft's output valuable?">
              Add the modifiers you are chasing. Pasted results are scored against this list
              automatically.
            </Empty>
          )}
          {mods.length > 0 && (
            <DesiredModsTable
              mods={mods}
              focusId={focusId}
              onPatch={patchMod}
              onRemove={(id) => setMods(mods.filter((x) => x.id !== id))}
              onTabOut={() => addBox.current?.focus()}
            />
          )}
          <div className="mt">
            <Autocomplete<{ ref: string }>
              inputRef={addBox}
              placeholder={
                ready
                  ? "Add a modifier — type roughly what you remember (e.g. “max life”, “cold res”)"
                  : "Loading modifier data…"
              }
              suggest={(q) =>
                ready && q.trim()
                  ? knowledge.searchStats(q, 12).map((s) => ({
                      key: s.ref,
                      value: { ref: s.ref },
                      label: <span className="mod">{s.ref}</span>,
                    }))
                  : []
              }
              onPick={(s) => addMod(s.ref, s.ref)}
              onFreeText={(t) => addMod(toTemplate(t))}
            />
          </div>
          <div className="mt">
            <SeedFromBase
              items={items}
              existing={mods}
              onSeed={(rows) => setMods([...mods, ...rows])}
            />
          </div>
        </>
      )}
    </Panel>
  );
}
