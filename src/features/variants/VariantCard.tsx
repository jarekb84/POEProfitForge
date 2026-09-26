import { useMemo, useState } from "react";
import type { Batch, Variant } from "@/domain/entities";
import { EXALTED, type Money } from "@/domain/money";
import { BatchLists } from "@/features/batches/BatchList";
import { BaseLinkButtons, LinksBar } from "@/features/crafts/LinksBar";
import { SwitchBackButton } from "@/features/league/LeagueLens";
import { MaterialPrices } from "@/features/prices/PriceStrip";
import { useRates } from "@/features/prices/snapshot.repo";
import type { ProfitLine } from "@/features/summary/profit";
import { IconCopy, IconPlus, IconTrash } from "@/ui/icons";
import { ConfirmButton, InlineText, NotesField, NumberField } from "@/ui/inputs";
import { MoneyInput, MoneyText } from "@/ui/money";
import { CurrencyIcon, Island, ListRow } from "@/ui/primitives";
import { PlanEditor } from "./PlanEditor";
import { costPerHit, formatChance, projectVariantCost } from "./projectedCost";
import { deleteVariant, duplicateVariant, updateVariant } from "./variant.repo";

export function VariantCard({
  variant,
  onStartBatch,
  batches,
  byBatch,
}: {
  variant: Variant;
  /** Absent while the lens is on another league: batches start only in the selected one. */
  onStartBatch: (() => void) | undefined;
  /** This variant's batches in the viewed league, for the count and the list on request. */
  batches: Batch[];
  byBatch: Map<string, ProfitLine>;
}) {
  const batchCount = batches.length;
  const [open, setOpen] = useState(variant.standard.length === 0);
  const rates = useRates();
  const cost = useMemo(() => projectVariantCost(variant, rates), [variant, rates]);

  return (
    <ListRow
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
      detail={<VariantDetail variant={variant} batches={batches} byBatch={byBatch} />}
    >
      <span className="lrow__title">{variant.name}</span>
      <span className="mat-icons" title="Standard material plan">
        {variant.standard.map((m) => (
          <span key={m.currency} className="mat-chip" title={`${m.qty}× ${m.currency}`}>
            <CurrencyIcon currency={m.currency} size={16} />
            <span className="mat-chip__qty">{m.qty}</span>
          </span>
        ))}
        {variant.standard.length === 0 && <span className="dim">no material plan</span>}
      </span>
      {variant.baseLinks.length > 0 && (
        <Island className="row" style={{ gap: 4 }}>
          <BaseLinkButtons variantLinks={variant.baseLinks} craftLinks={[]} />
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

function VariantDetail({
  variant,
  batches,
  byBatch,
}: {
  variant: Variant;
  batches: Batch[];
  byBatch: Map<string, ProfitLine>;
}) {
  const rates = useRates();
  const cost = useMemo(() => projectVariantCost(variant, rates), [variant, rates]);
  const [showShares, setShowShares] = useState(false);
  // The theory next to the practice: this variant's batches, one click away while taking notes.
  const [showBatches, setShowBatches] = useState(false);
  const materials = useMemo(
    () => [...new Set([...variant.standard, ...variant.situational].map((s) => s.currency))],
    [variant.standard, variant.situational],
  );

  return (
    <div className="stack">
      <div className="row row--between">
        <InlineText
          value={variant.name}
          onCommit={(name) => updateVariant(variant.id, { name })}
          className="heading heading--md"
        />
        <LinksBar
          kind="base"
          label="Base search for this variant"
          links={variant.baseLinks}
          onChange={(baseLinks) => updateVariant(variant.id, { baseLinks })}
          compact
        />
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

      <div className="row row--wrap" style={{ gap: 14 }}>
        <span className="row" style={{ gap: 6 }}>
          <span className="label">Typical base cost</span>
          <MoneyInput
            size="sm"
            value={variant.baseEstimate ?? { amount: 0, currency: EXALTED }}
            onChange={(baseEstimate: Money) => updateVariant(variant.id, { baseEstimate })}
          />
        </span>
        <span
          className="row"
          style={{ gap: 6 }}
          title="How often one attempt lands the target (a Craft of Exile estimate). Empty = every attempt counts."
        >
          <span className="label">Hit chance</span>
          <NumberField
            value={
              variant.hitChance === undefined
                ? undefined
                : Math.round(variant.hitChance * 1000) / 10
            }
            min={0}
            width={56}
            placeholder="100"
            suffix={<span className="dim">%</span>}
            onCommit={(pct) =>
              updateVariant(variant.id, {
                hitChance: pct !== undefined && pct > 0 && pct < 100 ? pct / 100 : undefined,
              })
            }
          />
        </span>
        <span className="row" style={{ gap: 6 }}>
          <span className="label">Projected / item</span>
          <MoneyText divine={cost.totalDivine} size="lg" />
          {variant.hitChance !== undefined && (
            <>
              <span className="label">/ hit</span>
              <MoneyText divine={costPerHit(cost.totalDivine, variant.hitChance) ?? 0} size="lg" />
            </>
          )}
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => setShowShares((s) => !s)}
          >
            {showShares ? "Hide" : "Cost breakdown"}
          </button>
        </span>
      </div>

      {showShares && (
        <table className="table table--compact" style={{ maxWidth: 520 }}>
          <thead>
            <tr>
              <th>Material</th>
              <th className="r">Qty</th>
              <th className="r">Cost</th>
              <th className="r">Share</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {cost.baseDivine !== undefined && (
              <ShareRow
                label="Base"
                divine={cost.baseDivine}
                share={cost.baseDivine / cost.totalDivine}
              />
            )}
            {cost.materials.map((m) => (
              <ShareRow
                key={m.currency}
                label={
                  <span className="row" style={{ gap: 6 }}>
                    <CurrencyIcon currency={m.currency} size={18} /> {m.currency}
                  </span>
                }
                qty={m.qty}
                divine={m.divine}
                share={m.share}
              />
            ))}
          </tbody>
        </table>
      )}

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

function ShareRow({
  label,
  qty,
  divine,
  share,
}: {
  label: React.ReactNode;
  qty?: number;
  divine: number | undefined;
  share: number | undefined;
}) {
  return (
    <tr>
      <td>{label}</td>
      <td className="r">{qty ?? ""}</td>
      <td className="r">
        {divine === undefined ? (
          <span className="warn">no price</span>
        ) : (
          <MoneyText divine={divine} />
        )}
      </td>
      <td className="r">{share === undefined ? "—" : `${Math.round(share * 100)}%`}</td>
      <td style={{ width: 120 }}>
        <div className="bar">
          <div className="bar__fill" style={{ width: `${Math.round((share ?? 0) * 100)}%` }} />
        </div>
      </td>
    </tr>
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
