import { useMemo, useState } from "react";
import { href, navigate } from "@/app/router";
import { useAllBatches } from "@/features/batches/batch.repo";
import { useAllItems } from "@/features/items/item.repo";
import { PriceStrip } from "@/features/prices/PriceStrip";
import { groupBy } from "@/features/summary/profit";
import { useAllVariants } from "@/features/variants/variant.repo";
import { IconPlus, IconTrash } from "@/ui/icons";
import { ConfirmButton } from "@/ui/inputs";
import { MoneyText } from "@/ui/money";
import { Empty, ListRow, PageTitle, Panel, Pill } from "@/ui/primitives";
import { createCraft, deleteCraft, useCrafts } from "./craft.repo";

export function CraftsPage() {
  const crafts = useCrafts();
  const variants = useAllVariants();
  const batches = useAllBatches();
  const items = useAllItems();
  const [name, setName] = useState("");

  const byCraft = useMemo(() => groupBy(items ?? [], (i) => i.craftId), [items]);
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
        <div className="list">
          {crafts?.map((c) => {
            const p = byCraft.get(c.id);
            const vCount = variants?.filter((v) => v.craftId === c.id).length ?? 0;
            const open = openBatches.get(c.id) ?? 0;
            return (
              <ListRow
                key={c.id}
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
                  {p && ` · ${p.items} items`}
                </span>
                {p && p.items > 0 && (
                  <Pill
                    tone={p.profit >= 0 ? "gain" : "loss"}
                    title="Profit to date, normalized to divine"
                  >
                    <MoneyText divine={p.profit} signed tone="none" />
                    {p.profit >= 0 ? "Profit" : "Loss"}
                  </Pill>
                )}
                {p && p.unsold > 0 && <Pill tone="muted">{p.unsold} unsold</Pill>}
              </ListRow>
            );
          })}
        </div>
      </Panel>
    </>
  );
}
