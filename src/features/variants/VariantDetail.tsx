// A variant opened: what it crafts for and from, its priced material plans, cost and odds, batches and their time, notes.
import type { Batch, Craft, Variant } from "@/domain/entities";
import { BatchLists } from "@/features/batches/BatchList";
import {
  type BuildBase,
  baseChoicesFor,
  baseSearchLinks,
  baseSearchOf,
  buildOf,
} from "@/features/builds/bound";
import { BaseLinkButtons, LinksBar } from "@/features/crafts/LinksBar";
import type { ProfitLine } from "@/features/summary/profit";
import { VariantTiming } from "@/features/timing/VariantTiming";
import { InlineText, NotesField } from "@/ui/inputs";
import { VariantPlans } from "./PlanEditor";
import type { ProjectedCost } from "./projectedCost";
import { VariantCost } from "./VariantCost";
import { updateVariant } from "./variant.repo";

export function VariantDetail({
  craft,
  variant,
  batches,
  byBatch,
  cost,
  buildBase,
  addingNotes,
  onNotesDone,
}: {
  craft: Craft;
  variant: Variant;
  batches: Batch[];
  byBatch: Map<string, ProfitLine>;
  cost: ProjectedCost;
  buildBase: BuildBase | undefined;
  /** The card's "add notes" was clicked: open the editor at the foot. */
  addingNotes: boolean;
  onNotesDone: () => void;
}) {
  const builds = craft.builds ?? [];
  const choices = baseChoicesFor(craft, variant);
  const own = baseSearchOf(craft, variant);
  // Every base search it could start from, here where there's room for them.
  const searchLinks = baseSearchLinks(choices);

  return (
    <div className="stack">
      <div className="row row--between row--wrap">
        <span className="row row--wrap" style={{ gap: 10 }}>
          <InlineText
            value={variant.name}
            onCommit={(name) => updateVariant(variant.id, { name })}
            className="heading heading--md"
          />
          {builds.length > 0 && (
            <select
              className="input input--sm"
              value={buildOf(craft, variant.buildId) ? variant.buildId : ""}
              title="The build this variant crafts for: only its searches price it, and its base search stands in for base links and cost"
              onChange={(e) => {
                const buildId = e.target.value || undefined;
                // A base belongs to a build: keep it only if the new build could start from it.
                const keeps = baseChoicesFor(craft, { buildId }).some((t) => t.id === own?.id);
                updateVariant(variant.id, {
                  buildId,
                  baseSearchId: keeps ? variant.baseSearchId : undefined,
                });
              }}
            >
              <option value="">Every build</option>
              {builds.map((b) => (
                <option key={b.id} value={b.id}>
                  for {b.name}
                </option>
              ))}
            </select>
          )}
          {choices.length > 0 && (
            <select
              className="input input--sm"
              value={own?.id ?? ""}
              title="The base this variant starts from: its trade search is where bases are bought, and its price is the base cost"
              onChange={(e) =>
                updateVariant(variant.id, { baseSearchId: e.target.value || undefined })
              }
            >
              <option value="">Any base</option>
              {choices.map((t) => (
                <option key={t.id} value={t.id}>
                  from {t.name}
                </option>
              ))}
            </select>
          )}
        </span>
        <span className="row row--wrap" style={{ gap: 6 }}>
          {searchLinks.length > 0 && (
            <>
              <span className="label" title="Base searches on the Builds tab, read live">
                Base searches
              </span>
              <BaseLinkButtons links={searchLinks} from="build" />
            </>
          )}
          <LinksBar
            kind="base"
            label={searchLinks.length > 0 ? "" : "Base search for this variant"}
            links={variant.baseLinks}
            onChange={(baseLinks) => updateVariant(variant.id, { baseLinks })}
            compact
          />
        </span>
      </div>

      <VariantPlans variant={variant} />

      <VariantCost variant={variant} cost={cost} buildBase={buildBase} />

      {/* The theory next to the practice: open batches a click away, closed ones on request. */}
      {batches.length > 0 && (
        <div className="stack" style={{ gap: 6 }}>
          <span className="label">Batches</span>
          <BatchLists
            batches={batches}
            variantById={new Map([[variant.id, variant]])}
            byBatch={byBatch}
            showVariant={false}
            foldClosed
          />
          <VariantTiming batches={batches} />
        </div>
      )}

      {(variant.notes || addingNotes) && (
        <NotesField
          value={variant.notes}
          onCommit={(notes) => updateVariant(variant.id, { notes })}
          placeholder="Why this variant, and what it taught you…"
          editing={addingNotes}
          onDone={onNotesDone}
        />
      )}
    </div>
  );
}
