import { useMemo, useState } from "react";
import { newId } from "@/db/ids";
import type { Craft, OutcomeTier } from "@/domain/entities";
import { DIVINE, freeze, type Money } from "@/domain/money";
import { updateCraft } from "@/features/crafts/craft.repo";
import { useLatestSnapshot } from "@/features/prices/snapshot.repo";
import { useLeague } from "@/features/settings/settings.repo";
import { buildTradeSearchUrl, knowledge } from "@/knowledge";
import { IconExternal, IconPlus, IconX } from "@/ui/icons";
import { InlineText, NumberField } from "@/ui/inputs";
import { MoneyAsPaid, MoneyInput, MoneyText } from "@/ui/money";
import { ageDays, Empty, Panel, shortDate, stalenessClass, useKnowledge } from "@/ui/primitives";
import { useToast } from "@/ui/toast";

/**
 * Outcome tiers: the quality brackets a craft's results fall into, each with
 * a saved trade search and the last price seen there. Re-checking is one
 * click to open the search and one field to record what was seen.
 */
export function OutcomeTiersPanel({ craft }: { craft: Craft }) {
  const setTiers = (outcomeTiers: OutcomeTier[]) => updateCraft(craft.id, { outcomeTiers });
  const patch = (id: string, p: Partial<OutcomeTier>) =>
    setTiers(craft.outcomeTiers.map((t) => (t.id === id ? { ...t, ...p } : t)));
  const ready = useKnowledge();
  const league = useLeague();

  const suggestedUrl = useMemo(() => {
    if (!ready) return undefined;
    const ids = craft.desiredMods
      .map((m) => {
        const stat = knowledge.statByTemplateText(m.statRef ?? m.template);
        return stat ? knowledge.tradeStatId(stat) : undefined;
      })
      .filter((x): x is string => !!x);
    return ids.length > 0
      ? buildTradeSearchUrl({ league, statIds: ids, rarity: "nonunique" })
      : undefined;
  }, [craft.desiredMods, league, ready]);

  return (
    <Panel
      flourish
      title="Outcome tiers"
      right={
        <button
          type="button"
          className="btn btn--sm"
          onClick={() =>
            setTiers([
              ...craft.outcomeTiers,
              {
                id: newId(),
                name: `Tier ${craft.outcomeTiers.length + 1}`,
                tradeUrl: suggestedUrl,
              },
            ])
          }
        >
          <IconPlus /> Tier
        </button>
      }
    >
      {craft.outcomeTiers.length === 0 && (
        <Empty title="No outcome tiers yet">
          Describe the quality brackets your results land in (“2 prefixes + 2 suffixes”), save a
          trade search for each, and record what you see there. A tier whose price collapses is your
          saturation warning.
        </Empty>
      )}
      <div className="list">
        {craft.outcomeTiers.map((t) => (
          <TierRow
            key={t.id}
            tier={t}
            onPatch={(p) => patch(t.id, p)}
            onRemove={() => setTiers(craft.outcomeTiers.filter((x) => x.id !== t.id))}
          />
        ))}
      </div>
    </Panel>
  );
}

function TierRow({
  tier,
  onPatch,
  onRemove,
}: {
  tier: OutcomeTier;
  onPatch: (p: Partial<OutcomeTier>) => void;
  onRemove: () => void;
}) {
  const snapshot = useLatestSnapshot();
  const toast = useToast();
  const [draft, setDraft] = useState<Money>({ amount: 0, currency: DIVINE });
  const [editUrl, setEditUrl] = useState(false);
  const age = ageDays(tier.observed?.at);

  const record = () => {
    if (draft.amount <= 0) return;
    if (!snapshot) return toast.error("No price snapshot — refresh prices first.");
    try {
      onPatch({
        observed: {
          price: freeze(draft, snapshot.rates, snapshot.id),
          at: new Date().toISOString(),
        },
      });
      setDraft({ amount: 0, currency: DIVINE });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <div className="lrow">
      <div className="lrow__main">
        <InlineText
          value={tier.name}
          onCommit={(name) => onPatch({ name })}
          className="lrow__title"
          placeholder="Tier name"
        />
        {tier.tradeUrl && !editUrl ? (
          <a
            className="btn btn--sm"
            href={tier.tradeUrl}
            target="_blank"
            rel="noreferrer"
            title={tier.tradeUrl}
          >
            <IconExternal /> Open search
          </a>
        ) : null}
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          onClick={() => setEditUrl((e) => !e)}
        >
          {tier.tradeUrl ? "Change link" : "Set trade link"}
        </button>
        {editUrl && (
          <input
            className="input input--sm"
            style={{ width: 260 }}
            placeholder="https://www.pathofexile.com/trade2/search/…"
            defaultValue={tier.tradeUrl ?? ""}
            // biome-ignore lint/a11y/noAutofocus: opened by an explicit click
            autoFocus
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                onPatch({ tradeUrl: (e.target as HTMLInputElement).value.trim() || undefined });
                setEditUrl(false);
              }
              if (e.key === "Escape") setEditUrl(false);
            }}
            onBlur={(e) => {
              onPatch({ tradeUrl: e.target.value.trim() || undefined });
              setEditUrl(false);
            }}
          />
        )}
        <span
          className="lrow__meta row"
          style={{ gap: 4 }}
          title="Grade score at which a result is suggested to be this tier"
        >
          score ≥{" "}
          <NumberField
            value={tier.minScore}
            min={0}
            step={0.5}
            width={52}
            placeholder="—"
            onCommit={(minScore) => onPatch({ minScore })}
          />
        </span>
        <span style={{ marginLeft: "auto" }} className="row">
          {tier.observed ? (
            <span
              className={`lrow__meta ${stalenessClass(tier.observed.at)}`}
              title={`Observed ${new Date(tier.observed.at).toLocaleString()}`}
            >
              last seen{" "}
              <MoneyAsPaid money={tier.observed.price} divine={tier.observed.price.divine} /> ={" "}
              <MoneyText divine={tier.observed.price.divine} /> · {shortDate(tier.observed.at)}
              {age !== undefined && age > 3 && ` (${Math.round(age)}d old)`}
            </span>
          ) : (
            <span className="lrow__meta warn">never observed</span>
          )}
          <MoneyInput
            size="sm"
            value={draft}
            onChange={setDraft}
            onSubmit={record}
            placeholder="seen at"
          />
          <button
            type="button"
            className="btn btn--sm btn--primary"
            onClick={record}
            disabled={draft.amount <= 0}
          >
            Record
          </button>
          <button
            type="button"
            className="btn btn--ghost btn--sm btn--icon btn--danger"
            title="Remove tier"
            onClick={onRemove}
          >
            <IconX />
          </button>
        </span>
      </div>
    </div>
  );
}
