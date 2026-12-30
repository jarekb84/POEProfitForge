// A captured listing as the item it is: its price and score, then its lines, prefixes before suffixes. The plot's hover and the table's.
import type { ListedModifier } from "@/domain/item-text/trade-results";
import { MoneyText } from "@/ui/money";
import { durationText } from "@/ui/time";
import type { Offer } from "../offers";

/** The implicit, prefixes, suffixes, then what the page didn't place; each as the site had them. */
const ORDER = ["implicit", "P", "S"];
const place = (m: ListedModifier): number => {
  const at = ORDER.indexOf(m.kind === "implicit" ? "implicit" : (m.tier?.[0] ?? ""));
  return at < 0 ? ORDER.length : at;
};

export function ListedLines({ modifiers }: { modifiers: readonly ListedModifier[] }) {
  return modifiers
    .filter((m) => m.kind !== "rune")
    .sort((a, b) => place(a) - place(b))
    .map((m, i) => (
      // biome-ignore lint/suspicious/noArrayIndexKey: static per listing, and lines can repeat
      <div key={i} className={`mod mod--${m.kind ?? "explicit"}`}>
        {m.tier && <span className="dim market-plot__tier">{m.tier}</span>}
        {m.text}
      </div>
    ));
}

export function ListingTip({ offer: { listing, divine, score, hours } }: { offer: Offer }) {
  return (
    <>
      <div>
        <b>
          <MoneyText divine={divine} />
        </b>{" "}
        <span className="subtle">
          scoring {score}
          {hours !== undefined && `, listed ${durationText(hours / 24)}`}
        </span>
      </div>
      <div className="dim">
        {listing.name}
        {listing.corrupted && <span className="loss"> corrupted</span>}
      </div>
      <ListedLines modifiers={listing.modifiers} />
    </>
  );
}
