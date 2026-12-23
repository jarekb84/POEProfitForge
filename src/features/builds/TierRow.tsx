// One trade search at rest: its link, name, listings, last price, and the re-check typed on the row.
import { type ComponentProps, useState } from "react";
import { href } from "@/app/router";
import type { OutcomeTier, Variant } from "@/domain/craft";
import type { Money } from "@/domain/money";
import { LeagueLink } from "@/features/league/LeagueLink";
import { useLatestSnapshot, useSnapshot } from "@/features/prices/snapshot.repo";
import type { SearchDescription } from "@/knowledge/trade-describe";
import { DragGrip } from "@/ui/dragOrder";
import { IconArrowRight, IconEdit, IconExternal, IconPlus, IconX } from "@/ui/icons";
import { MoneyAsPaid, MoneyInput, MoneyText } from "@/ui/money";
import { Pill } from "@/ui/primitives";
import { ageDays, shortDate, stalenessClass } from "@/ui/time";
import { useGuarded } from "@/ui/toast";
import { CountInput, formatListings, NO_PRICE, useReading } from "./searchReading";

export function TierRow({
  tier,
  search,
  rowProps,
  grip,
  craftId,
  variants = [],
  onPatch,
  onEdit,
  onRemove,
  onAddVariant,
}: {
  tier: OutcomeTier;
  /** What its link looks for, when the link says. */
  search?: SearchDescription;
  /** Drag to reorder within its build: the row's drop target, and its handle while the build is edited. */
  rowProps: ComponentProps<"tr">;
  grip?: ComponentProps<typeof DragGrip>;
  craftId: string;
  /** For a base search: the variants starting from it. */
  variants?: Variant[];
  onPatch: (p: Partial<OutcomeTier>) => void;
  onEdit: () => void;
  onRemove: () => void;
  /** For a base search: a variant starting from it. */
  onAddVariant?: () => void;
}) {
  const snapshot = useLatestSnapshot();
  const observedSnap = useSnapshot(tier.observed?.price.snapshotId);
  // An observation frozen in another league is named, not aged: it is a different unit.
  const observedLeague =
    observedSnap && snapshot && observedSnap.league !== snapshot.league
      ? observedSnap.league
      : undefined;
  const guarded = useGuarded();
  const reading = useReading();
  const [count, setCount] = useState("");
  const [price, setPrice] = useState<Money>(NO_PRICE);
  const age = ageDays(tier.observed?.at);
  const empty = !count.trim() && price.amount <= 0;

  const record = () => {
    if (empty) return;
    const p = reading(count, price, tier.tradeUrl);
    if (!p.listings && !p.observed) return;
    return guarded(() => {
      onPatch(p);
      setCount("");
      setPrice(NO_PRICE);
    });
  };

  // Priced on another version of the search: the figure may be for something else.
  const outdated = tier.observed?.url !== undefined && tier.observed.url !== tier.tradeUrl;

  return (
    <tr {...rowProps}>
      <td>
        {grip ? (
          // In the link's place, at its size: the names don't move.
          <DragGrip {...grip} title="Drag to reorder" />
        ) : tier.tradeUrl ? (
          <LeagueLink
            url={tier.tradeUrl}
            className="btn btn--sm btn--icon"
            title="Open trade search"
          >
            <IconExternal />
          </LeagueLink>
        ) : (
          <span
            className="btn btn--sm btn--icon"
            style={{ opacity: 0.3 }}
            title="No trade link yet"
          >
            <IconExternal />
          </span>
        )}
      </td>
      <td className="tiers__name" title={search?.lines.join("\n")}>
        {tier.name}{" "}
        {search && search.text !== tier.name && (
          <span className="tiers__search">{search.text}</span>
        )}
        {tier.base && (
          <Pill tone="muted" size="xs" title="Base search — tracked here, left out of the spread">
            base
          </Pill>
        )}
        {variants.map((v) => (
          <a
            key={v.id}
            className="subtle"
            style={{ marginLeft: 8 }}
            href={href({ view: "craft", craftId, tab: "variants", focus: v.id })}
            title="A variant starting from this base"
          >
            <IconArrowRight width={12} height={12} /> {v.name}
          </a>
        ))}
      </td>
      <td className="r num">
        {tier.listings ? (
          <span
            className={stalenessClass(tier.listings.at)}
            title={`Counted ${new Date(tier.listings.at).toLocaleString()}`}
          >
            {formatListings(tier.listings)}
          </span>
        ) : null}
      </td>
      <td>
        {tier.observed && observedLeague ? (
          <span
            className="lrow__meta warn"
            title={`Observed in ${observedLeague} on ${new Date(tier.observed.at).toLocaleString()} — a different economy. Open the trade search and record what it sells for now.`}
          >
            <MoneyAsPaid money={tier.observed.price} /> in {observedLeague} · re-check
          </span>
        ) : tier.observed ? (
          <span
            className={`lrow__meta ${stalenessClass(tier.observed.at)}`}
            title={`Observed ${new Date(tier.observed.at).toLocaleString()}`}
          >
            <MoneyAsPaid money={tier.observed.price} /> ={" "}
            <MoneyText divine={tier.observed.price.divine} at={tier.observed.price.snapshotId} /> ·{" "}
            {shortDate(tier.observed.at)}
            {age !== undefined && age > 3 && ` (${Math.round(age)}d old)`}
            {outdated && (
              <span className="warn" title="The link changed after this price was recorded">
                {" "}
                · older search
              </span>
            )}
          </span>
        ) : (
          <span className="lrow__meta warn">never</span>
        )}
      </td>
      <td>
        <span className="row" style={{ gap: 4 }}>
          <CountInput value={count} onChange={setCount} onEnter={record} />
          <MoneyInput
            size="sm"
            value={price}
            onChange={setPrice}
            onSubmit={record}
            placeholder="seen at"
          />
          <button
            type="button"
            className="btn btn--sm btn--primary"
            onClick={record}
            disabled={empty}
          >
            Record
          </button>
        </span>
      </td>
      <td>
        <span className="row" style={{ gap: 2, justifyContent: "flex-end" }}>
          {onAddVariant && (
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={onAddVariant}
              title="A variant starting from this base — the build's plan copied, with this search as its base link and price"
            >
              <IconPlus /> Variant
            </button>
          )}
          <button
            type="button"
            className="btn btn--ghost btn--sm btn--icon"
            title="Edit name, link and build"
            onClick={onEdit}
          >
            <IconEdit />
          </button>
          <button
            type="button"
            className="btn btn--ghost btn--sm btn--icon btn--danger"
            title="Remove search"
            onClick={onRemove}
          >
            <IconX />
          </button>
        </span>
      </td>
    </tr>
  );
}
