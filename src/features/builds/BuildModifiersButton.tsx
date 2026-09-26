// A build's way to its wish list: open it, or start one (a copy of the craft's) and open that.
import { navigate } from "@/app/router";
import type { Build } from "@/domain/entities";
import { createBuildWishList } from "@/features/grading/wishlist.repo";
import { IconArrowRight, IconPlus } from "@/ui/icons";

export function BuildModifiersButton({ craftId, build }: { craftId: string; build: Build }) {
  const go = () => navigate({ view: "craft", craftId, tab: "modifiers", focus: build.id });
  return build.desiredMods ? (
    <button
      type="button"
      className="btn btn--ghost btn--sm"
      title={`${build.name}'s own wish list — it grades the variants bound to this build`}
      onClick={go}
    >
      Modifiers <IconArrowRight width={12} height={12} />
    </button>
  ) : (
    <button
      type="button"
      className="btn btn--ghost btn--sm"
      title="A wish list for this build alone, starting as a copy of the craft's. It grades the variants bound to this build."
      onClick={async () => {
        await createBuildWishList(craftId, build.id);
        go();
      }}
    >
      <IconPlus /> Modifiers
    </button>
  );
}
