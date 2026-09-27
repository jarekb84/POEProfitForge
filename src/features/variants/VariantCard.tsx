import { useEffect, useMemo, useState } from "react";
import type { Batch, Craft, Variant } from "@/domain/entities";
import { BatchLists } from "@/features/batches/BatchList";
import { baseLinksFor, buildOf } from "@/features/builds/bound";
import { useBuildBase } from "@/features/builds/useBuildBase";
import { BaseLinkButtons, LinksBar } from "@/features/crafts/LinksBar";
import { SwitchBackButton } from "@/features/league/LeagueLens";
import { MaterialPrices } from "@/features/prices/PriceStrip";
import { useRates } from "@/features/prices/snapshot.repo";
import type { ProfitLine } from "@/features/summary/profit";
import { DragGrip } from "@/ui/dragOrder";
import { IconCopy, IconPlus, IconTrash } from "@/ui/icons";
import { ConfirmButton, InlineText, NotesField } from "@/ui/inputs";
import { MoneyText } from "@/ui/money";
import { CurrencyIcon, Island, ListRow, Pill } from "@/ui/primitives";
import { PlanEditor } from "./PlanEditor";
import { costPerHit, formatChance, projectVariantCost } from "./projectedCost";
import { VariantCost } from "./VariantCost";
import { deleteVariant, duplicateVariant, updateVariant } from "./variant.repo";

export function VariantCard({
  craft,
  variant,
  onStartBatch,
  batches,
  byBatch,
  initiallyOpen = false,
  grip,
}: {
  craft: Craft;
  variant: Variant;
  /** Absent while the lens is on another league: batches start only in the selected one. */
  onStartBatch: (() => void) | undefined;
  /** This variant's batches in the viewed league, for the count and the list on request. */
  batches: Batch[];
  byBatch: Map<string, ProfitLine>;
  /** Open on arrival — the variant a link from another tab pointed at. */
  initiallyOpen?: boolean;
  /** The drag handle, when the list it sits in can be reordered. */
  grip?: Parameters<typeof DragGrip>[0];
}) {
  const batchCount = batches.length;
  const [open, setOpen] = useState(initiallyOpen || variant.standard.length === 0);
  const rates = useRates();
  const build = buildOf(craft, variant.buildId);
  const buildBase = useBuildBase(craft, variant.buildId);
  const cost = useMemo(
    () => projectVariantCost(variant, rates, buildBase?.divine),
    [variant, rates, buildBase],
  );
  const links = baseLinksFor(craft, variant);
  const rowId = `variant-${variant.id}`;
  useEffect(() => {
    if (initiallyOpen) document.getElementById(rowId)?.scrollIntoView({ block: "start" });
  }, [initiallyOpen, rowId]);

  return (
    <ListRow
      id={rowId}
      open={open}
      onToggle={() => setOpen((o) => !o)}
      actions={
        <>
          {onStartBatch ? (
            <button type="button" className="btn btn--sm btn--primary" onClick={onStartBatch}>
              Start batch
            </button>
          ) : (
            <SwitchBackButton />
          )}
          <button
            type="button"
            className="btn btn--ghost btn--sm btn--icon"
            title="Duplicate variant"
            onClick={() => duplicateVariant(variant.id)}
          >
            <IconCopy />
          </button>
          <ConfirmButton
            className="btn btn--ghost btn--sm btn--icon btn--danger"
            title="Delete variant and its batches"
            onConfirm={() => deleteVariant(variant.id)}
            confirmText="!"
          >
            <IconTrash />
          </ConfirmButton>
        </>
      }
      alwaysShowActions
      detail={
        <VariantDetail
          craft={craft}
          variant={variant}
          batches={batches}
          byBatch={byBatch}
          cost={cost}
          buildBase={buildBase}
        />
      }
    >
      {grip && <DragGrip {...grip} />}
      <span className="lrow__title">{variant.name}</span>
      {build && <BuildPill name={build.name} />}
      <span className="mat-icons" title="Standard material plan">
        {variant.standard.map((m) => (
          <span key={m.currency} className="mat-chip" title={`${m.qty}× ${m.currency}`}>
            <CurrencyIcon currency={m.currency} size={16} />
            <span className="mat-chip__qty">{m.qty}</span>
          </span>
        ))}
        {variant.standard.length === 0 && <span className="dim">no material plan</span>}
      </span>
      {links.from !== "craft" && links.links.length > 0 && (
        <Island className="row" style={{ gap: 4 }}>
          <BaseLinkButtons {...links} />
        </Island>
      )}
      <span className="lrow__meta">
        {batchCount} batch{batchCount === 1 ? "" : "es"}
      </span>
      {variant.notes && (
        <span className="lrow__meta dim" title={variant.notes}>
          notes
        </span>
      )}
      <span
        className="lrow__meta"
        title="Projected per-item cost at current prices (materials + base estimate)"
      >
        ≈ <MoneyText divine={cost.totalDivine} /> / item
        {variant.hitChance !== undefined && (
          <span title={`${formatChance(variant.hitChance)} of attempts hit the target`}>
            {" "}
            · <MoneyText divine={costPerHit(cost.totalDivine, variant.hitChance) ?? 0} /> / hit
          </span>
        )}
        {cost.missing.length > 0 && (
          <span className="warn"> (unpriced: {cost.missing.length})</span>
        )}
      </span>
    </ListRow>
  );
}

/** "for Armour/Evasion gloves" — the build a variant crafts for. */
export function BuildPill({ name }: { name: string }) {
  return (
    <Pill tone="gold" size="xs" title="The build this variant crafts for">
      <span className="dim" style={{ fontWeight: 400 }}>
        for
      </span>
      {name}
    </Pill>
  );
}

function VariantDetail({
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
  cost: ReturnType<typeof projectVariantCost>;
  buildBase: Parameters<typeof VariantCost>[0]["buildBase"];
}) {
  // The theory next to the practice: this variant's batches, one click away while taking notes.
  const [showBatches, setShowBatches] = useState(false);
  const materials = useMemo(
    () => [...new Set([...variant.standard, ...variant.situational].map((s) => s.currency))],
    [variant.standard, variant.situational],
  );
  const builds = craft.builds ?? [];
  const links = baseLinksFor(craft, variant);

  return (
    <div className="stack">
      <div className="row row--between row--wrap">
        <span className="row" style={{ gap: 10 }}>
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
              onChange={(e) => updateVariant(variant.id, { buildId: e.target.value || undefined })}
            >
              <option value="">Every build</option>
              {builds.map((b) => (
                <option key={b.id} value={b.id}>
                  for {b.name}
                </option>
              ))}
            </select>
          )}
        </span>
        <span className="row row--wrap" style={{ gap: 6 }}>
          {links.from === "build" && (
            <>
              <span className="label" title="The build's base searches, read live">
                Base search from build
              </span>
              <BaseLinkButtons {...links} />
            </>
          )}
          <LinksBar
            kind="base"
            label={links.from === "build" ? "" : "Base search for this variant"}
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

export function AddVariantButton({ onAdd }: { onAdd: (name: string) => void }) {
  const [name, setName] = useState("");
  return (
    <div className="row">
      <input
        className="input grow"
        placeholder="New variant — e.g. “Perfect regal + 3 greater exalts”"
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && name.trim()) {
            onAdd(name.trim());
            setName("");
          }
        }}
      />
      <button
        type="button"
        className="btn btn--primary"
        disabled={!name.trim()}
        onClick={() => {
          onAdd(name.trim());
          setName("");
        }}
      >
        <IconPlus /> Variant
      </button>
    </div>
  );
}
