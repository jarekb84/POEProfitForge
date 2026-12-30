// All crafts, one row each, with what they made in the league.
import { useMemo, useState } from "react";
import { href, navigate } from "@/app/router";
import type { Craft } from "@/domain/craft";
import { craftStatsByLeague } from "@/features/league/league";
import { useViewedData } from "@/features/league/lens";
import { PriceStrip } from "@/features/prices/PriceStrip";
import type { ProfitLine } from "@/features/summary/profit";
import { useAllVariants } from "@/features/variants/variant.repo";
import { IconPlus, IconTrash } from "@/ui/icons";
import { ConfirmButton } from "@/ui/inputs";
import { MoneyText } from "@/ui/money";
import { Empty, ListRow, PageTitle, Panel, Pill } from "@/ui/primitives";
import { VirtualList } from "@/ui/VirtualList";
import { createCraft, deleteCraft, useCrafts } from "./craft.repo";

const craftKey = (c: Craft) => c.id;

export function CraftsPage() {
  const crafts = useCrafts();
  const variants = useAllVariants();
  const { batches, items, viewing, all } = useViewedData();
  const [name, setName] = useState("");

  // Per league so nothing is ever summed across leagues; a craft with no
  // batches in a league has no line there ("untried"), not a zero line.
  const statsByLeague = useMemo(
    () => craftStatsByLeague(batches ?? [], items ?? []),
    [batches, items],
  );
  const linesFor = (craftId: string): Array<[string, ProfitLine]> => {
    const leagues = all ? [...statsByLeague.keys()] : viewing ? [viewing] : [];
    return leagues.flatMap((l) => {
      const line = statsByLeague.get(l)?.get(craftId);
      return line ? [[l, line] as [string, ProfitLine]] : [];
    });
  };
  const openBatches = useMemo(() => {
    const m = new Map<string, number>();
    for (const b of batches ?? [])
      if (b.stage !== "done") m.set(b.craftId, (m.get(b.craftId) ?? 0) + 1);
    return m;
  }, [batches]);

  const create = async () => {
    const n = name.trim();
    if (!n) return;
    const craft = await createCraft(n);
    setName("");
    navigate({ view: "craft", craftId: craft.id });
  };

  return (
    <>
      <PageTitle right={<PriceStrip />}>Crafts</PageTitle>
      <Panel flourish>
        <div className="row mb">
          <input
            className="input grow"
            placeholder="New craft — e.g. “Cold damage rings for Deadeye”"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && create()}
          />
          <button
            type="button"
            className="btn btn--primary"
            onClick={create}
            disabled={!name.trim()}
          >
            <IconPlus /> Create
          </button>
        </div>
        {crafts && crafts.length === 0 && (
          <Empty title="No crafts yet">Name a crafting idea above to start tracking it.</Empty>
        )}
        <VirtualList
          items={crafts ?? []}
          getKey={craftKey}
          estimateSize={40}
          gap={4}
          renderItem={(c) => {
            const vCount = variants?.filter((v) => v.craftId === c.id).length ?? 0;
            const open = openBatches.get(c.id) ?? 0;
            const lines = linesFor(c.id);
            return (
              <ListRow
                onActivate={() => navigate({ view: "craft", craftId: c.id })}
                actions={
                  <ConfirmButton
                    className="btn btn--ghost btn--sm btn--icon btn--danger"
                    title="Delete this craft and everything in it"
                    confirmText="!"
                    onConfirm={() => deleteCraft(c.id)}
                  >
                    <IconTrash />
                  </ConfirmButton>
                }
              >
                <a
                  className="lrow__title"
                  href={href({ view: "craft", craftId: c.id })}
                  style={{ color: "inherit" }}
                >
                  {c.name}
                </a>
                <span className="lrow__meta">
                  {vCount} variant{vCount === 1 ? "" : "s"}
                  {open > 0 && ` · ${open} open batch${open === 1 ? "" : "es"}`}
                  {!all && lines[0] && ` · ${lines[0][1].items} items`}
                  {!all && lines.length === 0 && viewing && (
                    <span className="dim"> · untried this league</span>
                  )}
                </span>
                {lines.map(([league, p]) => (
                  <CraftStats key={league} league={all ? league : undefined} line={p} />
                ))}
              </ListRow>
            );
          }}
        />
      </Panel>
    </>
  );
}

/** Profit / unsold pills for one league's line; labelled with the league only under "All leagues". */
function CraftStats({ league, line: p }: { league: string | undefined; line: ProfitLine }) {
  return (
    <span className="row" style={{ gap: 6 }}>
      {league && (
        <span className="lrow__meta">
          {league} · {p.items} items
        </span>
      )}
      {p.items > 0 && (
        <Pill
          tone={p.profit >= 0 ? "gain" : "loss"}
          title={`Profit to date in ${league ?? "this league"}'s divines`}
        >
          <MoneyText divine={p.profit} signed tone="none" />
          {p.profit >= 0 ? "Profit" : "Loss"}
        </Pill>
      )}
      {p.unsold > 0 && <Pill tone="muted">{p.unsold} unsold</Pill>}
      {p.scrapped > 0 && (
        <Pill tone="muted" title="Vendored for gold; their cost is in the profit figure">
          {p.scrapped} scrapped
        </Pill>
      )}
    </span>
  );
}
