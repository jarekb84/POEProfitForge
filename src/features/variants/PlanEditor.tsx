import type { Variant } from "@/domain/entities";
import type { CurrencyName } from "@/domain/money";
import { knowledge } from "@/knowledge";
import { useKnowledge } from "@/knowledge/ready";
import { Autocomplete } from "@/ui/autocomplete";
import { IconX } from "@/ui/icons";
import { NumberField } from "@/ui/inputs";
import { CurrencyIcon } from "@/ui/primitives";

/** Add-by-search over the whole currency catalogue — setup only, never the batch view. */
function CurrencySearch({
  onPick,
  exclude,
}: {
  onPick: (c: CurrencyName) => void;
  exclude: CurrencyName[];
}) {
  const ready = useKnowledge();
  return (
    <Autocomplete<CurrencyName>
      size="sm"
      placeholder={ready ? "Add material…" : "Loading…"}
      width={220}
      suggest={(q) =>
        (ready ? knowledge.searchCurrency(q, 10) : [])
          .filter((c) => !exclude.includes(c.name))
          .map((c) => ({
            key: c.name,
            value: c.name,
            label: (
              <>
                <CurrencyIcon currency={c.name} size={18} /> {c.name}
              </>
            ),
          }))
      }
      onPick={onPick}
    />
  );
}

export function PlanEditor({
  entries,
  onChange,
}: {
  entries: Variant["standard"];
  onChange: (e: Variant["standard"]) => void;
}) {
  return (
    <div className="stack" style={{ gap: 6 }}>
      {entries.map((e) => (
        <div key={e.currency} className="row">
          <CurrencyIcon currency={e.currency} size={20} />
          <span className="grow">{e.currency}</span>
          <NumberField
            value={e.qty}
            min={0}
            width={60}
            onCommit={(qty) =>
              onChange(
                entries.map((x) => (x.currency === e.currency ? { ...x, qty: qty ?? 0 } : x)),
              )
            }
          />
          <button
            type="button"
            className="btn btn--ghost btn--sm btn--icon"
            title="Remove"
            onClick={() => onChange(entries.filter((x) => x.currency !== e.currency))}
          >
            <IconX />
          </button>
        </div>
      ))}
      <CurrencySearch
        exclude={entries.map((e) => e.currency)}
        onPick={(currency) => onChange([...entries, { currency, qty: 1 }])}
      />
    </div>
  );
}

export function CurrencyListEditor({
  currencies,
  onChange,
}: {
  currencies: CurrencyName[];
  onChange: (c: CurrencyName[]) => void;
}) {
  return (
    <div className="stack" style={{ gap: 6 }}>
      {currencies.map((c) => (
        <div key={c} className="row">
          <CurrencyIcon currency={c} size={20} />
          <span className="grow">{c}</span>
          <button
            type="button"
            className="btn btn--ghost btn--sm btn--icon"
            title="Remove"
            onClick={() => onChange(currencies.filter((x) => x !== c))}
          >
            <IconX />
          </button>
        </div>
      ))}
      <CurrencySearch exclude={currencies} onPick={(c) => onChange([...currencies, c])} />
    </div>
  );
}
