// A variant opened: what it crafts for and from, its material plans, its cost, notes, batches.
import { useMemo, useState } from "react";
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
import { MaterialPrices } from "@/features/prices/PriceStrip";
import type { ProfitLine } from "@/features/summary/profit";
import { InlineText, NotesField } from "@/ui/inputs";
import { PlanEditor } from "./PlanEditor";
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
}: {
  craft: Craft;
  variant: Variant;
  batches: Batch[];
  byBatch: Map<string, ProfitLine>;
  cost: ProjectedCost;
  buildBase: BuildBase | undefined;
}) {
  // The theory next to the practice: this variant's batches, one click away while taking notes.
  const [showBatches, setShowBatches] = useState(false);
  const materials = useMemo(
    () => [...new Set([...variant.standard, ...variant.situational].map((s) => s.currency))],
    [variant.standard, variant.situational],
  );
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

      <div className="grid-2">
        <div className="inset stack">
          <div className="label">Standard materials — applied to every item</div>
          <PlanEditor
            entries={variant.standard}
            onChange={(standard) => updateVariant(variant.id, { standard })}
            minQty={0}
            qtyTitle="How many each item gets — by “Apply plan to all”, or one click on the item"
          />
        </div>
        <div className="inset stack">
          <div className="label">Situational — one click away on good rolls, qty per click</div>
          <PlanEditor
            entries={variant.situational}
            onChange={(situational) => updateVariant(variant.id, { situational })}
            minQty={1}
            qtyTitle="How many one click adds. Removing always takes back one."
          />
        </div>
      </div>

      <div className="row row--wrap" style={{ gap: 10 }}>
        <span className="label">Material prices</span>
        <MaterialPrices currencies={materials} />
      </div>

      <VariantCost variant={variant} cost={cost} buildBase={buildBase} />

      <NotesField
        value={variant.notes}
        onCommit={(notes) => updateVariant(variant.id, { notes })}
        placeholder="Why this variant, and what it taught you…"
      />

      {batches.length > 0 && (
        <div className="stack" style={{ gap: 6 }}>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            style={{ alignSelf: "flex-start" }}
            onClick={() => setShowBatches((s) => !s)}
          >
            {showBatches
              ? "Hide batches"
              : `Show ${batches.length} batch${batches.length === 1 ? "" : "es"}`}
          </button>
          {showBatches && (
            <BatchLists
              batches={batches}
              variantById={new Map([[variant.id, variant]])}
              byBatch={byBatch}
              showVariant={false}
            />
          )}
        </div>
      )}
    </div>
  );
}
