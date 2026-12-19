// A variant's base searches: the one it starts from (or, from any base, every one it could), editable in place; a new one joins its build.
import type { Craft, RefLink, Variant } from "@/domain/entities";
import { baseChoicesFor, baseSearchLinks, baseSearchOf, buildOf } from "@/features/builds/bound";
import { addVariantBaseSearch, patchSearch } from "@/features/builds/search.repo";
import { LinksBar } from "@/features/crafts/LinksBar";
import { useGuarded } from "@/ui/toast";
import { updateVariant } from "./variant.repo";

/**
 * The searches live on the Builds tab, where their listings and price are
 * tracked; here they are the same records, so editing one edits it there.
 * Picking a base narrows the bar to its search ("Any base" brings the rest
 * back) — the way to set aside searches that don't apply, without deleting
 * what other variants use. A link added here becomes a base search of the
 * variant's build and the base the variant starts from. Links the variant
 * kept for itself before then stay its own, editable and removable.
 */
export function VariantBaseSearches({ craft, variant }: { craft: Craft; variant: Variant }) {
  const guarded = useGuarded();
  const own = baseSearchOf(craft, variant);
  const shown = own ? [own] : baseChoicesFor(craft, variant);
  const links = baseSearchLinks(shown);
  const ownLinks = variant.baseLinks.filter((l) => l.kind === "base");
  const build = buildOf(craft, variant.buildId);

  // LinksBar hands back the whole list with one link edited: write that one back to its search.
  const editSearches = (next: RefLink[]) => {
    for (const l of next) {
      const t = shown.find((x) => x.id === l.id);
      if (t && (t.name !== l.label || t.tradeUrl !== l.url))
        void guarded(() => patchSearch(craft.id, t.id, { name: l.label, tradeUrl: l.url }));
    }
  };
  const addSearch = (link: RefLink) =>
    guarded(
      () => addVariantBaseSearch(variant.id, { name: link.label, tradeUrl: link.url }),
      `“${link.label}” is this variant's base now, and a base search ${build ? `of ${build.name}` : "of the craft"} on the Builds tab, where its price is tracked.`,
    );

  return (
    <span className="row row--wrap" style={{ gap: 6 }}>
      <span
        className="label"
        title="Kept on the Builds tab, where their listings and price are tracked; editing one here edits it there. Pick a base to see only its search."
      >
        {links.length + ownLinks.length === 1 ? "Base search" : "Base searches"}
      </span>
      {links.length > 0 && (
        <LinksBar
          kind="base"
          label=""
          links={links}
          onChange={editSearches}
          addable={false}
          removable={false}
        />
      )}
      <LinksBar
        kind="base"
        label=""
        links={variant.baseLinks}
        onChange={(baseLinks) => updateVariant(variant.id, { baseLinks })}
        onAdd={(link) => void addSearch(link)}
        compact
      />
    </span>
  );
}
