// The summary: which of its views is open (profit, returns, second look, restock), for which craft, a league at a time.
import { Fragment, type ReactNode, useMemo } from "react";
import { navigate } from "@/app/router";
import type { Batch, Item } from "@/domain/batch";
import type { Craft, Variant } from "@/domain/craft";
import { useCrafts } from "@/features/crafts/craft.repo";
import { itemsByLeague } from "@/features/league/league";
import { useViewedData } from "@/features/league/lens";
import { PriceStrip } from "@/features/prices/PriceStrip";
import { RestockPanel } from "@/features/restock/RestockPanel";
import { CraftNext } from "@/features/returns/CraftNext";
import { ReturnsPanel } from "@/features/returns/ReturnsPanel";
import { TimingPanel } from "@/features/timing/TimingPanel";
import { useAllVariants } from "@/features/variants/variant.repo";
import { Empty, LeagueHeading, PageTitle, Tabs } from "@/ui/primitives";
import { useRemembered } from "@/ui/useRemembered";
import { ProfitView } from "./ProfitView";
import { ReviewPanel, reviewCount } from "./ReviewPanel";
import { useSaleSpeed } from "./SpeedHint";

/** Each view answers one question, at an address of its own (`#/summary/returns`). */
const VIEWS = [
  { id: "profit", label: "Profit", title: "What came in, by day, batch, craft, variant or week" },
  {
    id: "returns",
    label: "Returns",
    title: "What each craft makes per item, per hour of work and per day of waiting",
  },
  {
    id: "review",
    label: "Second look",
    title: "Prices and sales worth a second look; the count is what's new in the last 12 hours",
  },
  { id: "restock", label: "Restock", title: "What crafting used, and how many to keep on hand" },
] as const;
type View = (typeof VIEWS)[number]["id"];

export interface Names {
  crafts: Map<string, Craft>;
  variants: Map<string, Variant>;
  batches: Map<string, Batch>;
}

export function SummaryPage({ tab }: { tab?: string }) {
  // The lens decides the league. Under "All leagues" every section below is
  // one league's figures; there is deliberately no grand total across them.
  const { items, batches, viewing, selected, all } = useViewedData();
  const crafts = useCrafts();
  const variants = useAllVariants();
  const speed = useSaleSpeed();
  const view: View = VIEWS.find((v) => v.id === tab)?.id ?? "profit";
  const [craft, setCraft] = useRemembered("summary.craft", "");

  const scoped = useMemo(
    () => (items ?? []).filter((i) => !craft || i.craftId === craft),
    [items, craft],
  );
  const sections = useMemo(
    () =>
      all
        ? [...itemsByLeague(scoped, batches ?? [])]
        : viewing
          ? [[viewing, scoped] as [string, Item[]]]
          : [],
    [all, viewing, scoped, batches],
  );
  const names = useMemo(
    (): Names => ({
      crafts: new Map((crafts ?? []).map((c) => [c.id, c])),
      variants: new Map((variants ?? []).map((v) => [v.id, v])),
      batches: new Map((batches ?? []).map((b) => [b.id, b])),
    }),
    [crafts, variants, batches],
  );
  const news = sections.reduce((n, [, list]) => n + reviewCount(list, speed), 0);

  const filter = (
    <select className="input input--sm" value={craft} onChange={(e) => setCraft(e.target.value)}>
      <option value="">All crafts</option>
      {(crafts ?? []).map((c) => (
        <option key={c.id} value={c.id}>
          {c.name}
        </option>
      ))}
    </select>
  );

  return (
    <>
      <PageTitle
        right={<PriceStrip />}
        nav={
          <Tabs<View>
            value={view}
            onChange={(t) => navigate({ view: "summary", tab: t === "profit" ? undefined : t })}
            tabs={VIEWS.map((v) => ({
              ...v,
              count: v.id === "review" && news > 0 ? news : undefined,
            }))}
          />
        }
      >
        Summary
      </PageTitle>
      {all && <div className="row row--end mb">{filter}</div>}
      {all && sections.length === 0 && <Empty title="Nothing to report yet" />}
      {sections.map(([league, list]) => (
        <Fragment key={league}>
          {all && <LeagueHeading league={league} />}
          <LeagueView
            view={view}
            league={league}
            items={list}
            names={names}
            filter={all ? undefined : filter}
            current={league === selected}
          />
        </Fragment>
      ))}
    </>
  );
}

/** One league's view. Never receives items from two leagues. */
function LeagueView({
  view,
  league,
  items,
  names,
  filter,
  current,
}: {
  view: View;
  league: string;
  items: Item[];
  names: Names;
  /** The craft filter, in the view's own heading when there is a single section. */
  filter?: ReactNode;
  /** The selected league: where new batches go. */
  current: boolean;
}) {
  // The batches behind these items, under the same craft filter.
  const batches = useMemo(() => {
    const ids = new Set(items.map((i) => i.batchId));
    return [...ids].flatMap((id) => names.batches.get(id) ?? []);
  }, [items, names]);
  switch (view) {
    case "profit":
      // What to craft next is a question about the league being played.
      return (
        <ProfitView
          items={items}
          names={names}
          controls={filter}
          next={current && <CraftNext items={items} names={names} />}
        />
      );
    case "returns":
      return (
        <>
          <ReturnsPanel items={items} names={names} controls={filter} />
          <TimingPanel
            batches={batches}
            crafts={names.crafts}
            variants={names.variants}
            batchById={names.batches}
          />
        </>
      );
    case "review":
      return <ReviewPanel items={items} controls={filter} />;
    case "restock":
      return <RestockPanel league={league} items={items} controls={filter} {...names} />;
  }
}
