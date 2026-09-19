import { useRef, useState } from "react";
import { newId } from "@/db/ids";
import type { Craft, OutcomeTier } from "@/domain/entities";
import { DIVINE, freeze, type Money } from "@/domain/money";
import { updateCraft } from "@/features/crafts/craft.repo";
import { useLatestSnapshot, useSnapshot } from "@/features/prices/snapshot.repo";
import { IconEdit, IconExternal, IconPlus, IconX } from "@/ui/icons";
import { NumberField } from "@/ui/inputs";
import { MoneyAsPaid, MoneyInput, MoneyText } from "@/ui/money";
import { ageDays, Empty, InfoTip, Panel, shortDate, stalenessClass } from "@/ui/primitives";
import { useToast } from "@/ui/toast";

/**
 * Outcome tiers: the quality brackets a craft's results fall into, each with
 * a saved trade search and the last price seen there. Re-checking is one
 * click on the link and one field to record what was seen — no edit mode.
 * Editing name / link / score is a separate mode per row.
 */
export function OutcomeTiersPanel({ craft }: { craft: Craft }) {
  const [editingId, setEditingId] = useState<string>();
  const setTiers = (outcomeTiers: OutcomeTier[]) => updateCraft(craft.id, { outcomeTiers });
  const patch = (id: string, p: Partial<OutcomeTier>) =>
    setTiers(craft.outcomeTiers.map((t) => (t.id === id ? { ...t, ...p } : t)));
  const remove = (id: string) => setTiers(craft.outcomeTiers.filter((x) => x.id !== id));

  const addTier = async () => {
    const id = newId();
    await setTiers([...craft.outcomeTiers, { id, name: "" }]);
    setEditingId(id);
  };

  return (
    <Panel
      flourish
      title="Outcome tiers"
      right={
        <button type="button" className="btn btn--sm" onClick={addTier}>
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
      {craft.outcomeTiers.length > 0 && (
        <table className="table tiers">
          <thead>
            <tr>
              <th style={{ width: 34 }} />
              <th>Tier</th>
              <th className="r" style={{ whiteSpace: "nowrap" }}>
                Score ≥{" "}
                <InfoTip text="Grade score at or above which a result is suggested to be this tier. Paste an item under “Try the rules” to see scores." />
              </th>
              <th>Last seen</th>
              <th>Seen at</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {craft.outcomeTiers.map((t) =>
              t.id === editingId ? (
                <TierEditRow
                  key={t.id}
                  tier={t}
                  onDone={(p) => {
                    if (!p.name.trim()) remove(t.id);
                    else patch(t.id, p);
                    setEditingId(undefined);
                  }}
                  onCancel={() => {
                    if (!t.name.trim()) remove(t.id);
                    setEditingId(undefined);
                  }}
                />
              ) : (
                <TierRow
                  key={t.id}
                  tier={t}
                  onPatch={(p) => patch(t.id, p)}
                  onEdit={() => setEditingId(t.id)}
                  onRemove={() => remove(t.id)}
                />
              ),
            )}
          </tbody>
        </table>
      )}
    </Panel>
  );
}

function TierRow({
  tier,
  onPatch,
  onEdit,
  onRemove,
}: {
  tier: OutcomeTier;
  onPatch: (p: Partial<OutcomeTier>) => void;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const snapshot = useLatestSnapshot();
  const observedSnap = useSnapshot(tier.observed?.price.snapshotId);
  // An observation frozen in another league is named, not aged: it is a different unit.
  const observedLeague =
    observedSnap && snapshot && observedSnap.league !== snapshot.league
      ? observedSnap.league
      : undefined;
  const toast = useToast();
  const [draft, setDraft] = useState<Money>({ amount: 0, currency: DIVINE });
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
    <tr>
      <td>
        {tier.tradeUrl ? (
          <a
            className="btn btn--sm btn--icon"
            href={tier.tradeUrl}
            target="_blank"
            rel="noreferrer"
            title={`Open trade search — ${tier.tradeUrl}`}
          >
            <IconExternal />
          </a>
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
      <td className="tiers__name">{tier.name}</td>
      <td className="r num">{tier.minScore ?? <span className="dim">—</span>}</td>
      <td>
        {tier.observed && observedLeague ? (
          <span
            className="lrow__meta warn"
            title={`Observed in ${observedLeague} on ${new Date(tier.observed.at).toLocaleString()} — a different economy. Open the trade search and record what it sells for now.`}
          >
            <MoneyAsPaid money={tier.observed.price} divine={tier.observed.price.divine} /> in{" "}
            {observedLeague} · re-check
          </span>
        ) : tier.observed ? (
          <span
            className={`lrow__meta ${stalenessClass(tier.observed.at)}`}
            title={`Observed ${new Date(tier.observed.at).toLocaleString()}`}
          >
            <MoneyAsPaid money={tier.observed.price} divine={tier.observed.price.divine} /> ={" "}
            <MoneyText divine={tier.observed.price.divine} /> · {shortDate(tier.observed.at)}
            {age !== undefined && age > 3 && ` (${Math.round(age)}d old)`}
          </span>
        ) : (
          <span className="lrow__meta warn">never</span>
        )}
      </td>
      <td>
        <span className="row" style={{ gap: 4 }}>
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
        </span>
      </td>
      <td>
        <span className="row" style={{ gap: 2, justifyContent: "flex-end" }}>
          <button
            type="button"
            className="btn btn--ghost btn--sm btn--icon"
            title="Edit name, link and score"
            onClick={onEdit}
          >
            <IconEdit />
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
      </td>
    </tr>
  );
}

/** Name → Tab → trade link → Tab → score; Enter or Done commits, Escape cancels. */
function TierEditRow({
  tier,
  onDone,
  onCancel,
}: {
  tier: OutcomeTier;
  onDone: (p: { name: string; tradeUrl?: string; minScore?: number }) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(tier.name);
  const [url, setUrl] = useState(tier.tradeUrl ?? "");
  const [score, setScore] = useState<number | undefined>(tier.minScore);
  // Enter blurs the score field to flush its commit, then reads through this ref.
  const scoreRef = useRef(score);
  const done = () => {
    const u = url.trim();
    onDone({
      name: name.trim(),
      tradeUrl: u ? (/^https?:\/\//.test(u) ? u : `https://${u}`) : undefined,
      minScore: scoreRef.current,
    });
  };
  const keys = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      // NumberField commits on blur; let it flush before reading.
      (e.target as HTMLElement).blur();
      queueMicrotask(done);
    }
    if (e.key === "Escape") onCancel();
  };
  return (
    <tr>
      <td colSpan={6}>
        <span className="row row--wrap" style={{ gap: 6 }} onKeyDown={keys} role="presentation">
          <input
            className="input input--sm grow"
            placeholder="Tier name — e.g. “2P2S + rarity”"
            value={name}
            // biome-ignore lint/a11y/noAutofocus: entering edit mode places the caret in the name
            autoFocus
            onChange={(e) => setName(e.target.value)}
            style={{ minWidth: 220 }}
          />
          <input
            className="input input--sm"
            placeholder="https://www.pathofexile.com/trade2/search/…"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            style={{ width: 300 }}
          />
          <span className="row" style={{ gap: 4 }}>
            <span className="dim">score ≥</span>
            <NumberField
              value={score}
              min={0}
              step={10}
              width={60}
              onCommit={(v) => {
                scoreRef.current = v;
                setScore(v);
              }}
            />
          </span>
          <button type="button" className="btn btn--sm btn--primary" onClick={done}>
            Done
          </button>
          <button type="button" className="btn btn--ghost btn--sm" onClick={onCancel}>
            Cancel
          </button>
        </span>
      </td>
    </tr>
  );
}
