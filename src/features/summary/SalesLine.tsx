// What a group's sales made, in a sentence: on average, usually, a good one, how many paid.
import type { SalesStats } from "@/features/returns/returns";
import { MoneyText } from "@/ui/money";

export function SalesLine({ stats: s }: { stats: SalesStats }) {
  return (
    <div className="subtle" title="Profit on the items that sold; what is unsold isn't in it">
      A sale made <MoneyText divine={s.average} signed tone="auto" /> on average,{" "}
      <MoneyText divine={s.usual} signed tone="auto" /> usually, more than{" "}
      <MoneyText divine={s.topTenth} signed tone="auto" /> one time in ten
      {s.whenPays !== undefined && (
        <>
          {" "}
          · {Math.round(s.pays * 100)}% paid, <MoneyText divine={s.whenPays} signed tone="auto" />{" "}
          when they did
        </>
      )}{" "}
      · the best <MoneyText divine={s.best} signed tone="auto" />
    </div>
  );
}
