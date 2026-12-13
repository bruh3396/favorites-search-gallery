import { Readable, computed } from "@/core/utils/reactive/signal";
import { Button } from "@/core/ui/components/button/button";
import { FloatingPill } from "@/core/ui/components/floating_pill/floating_pill";
import { IconButton } from "@/core/ui/components/icon_button/icon_button";
import { h } from "@/core/ui/h/h";

export const MobileFavoritesSearchPageClass = {
  root: "fsg-MobileFavoritesSearchPage",
  head: "fsg-MobileFavoritesSearchPage-head",
  back: "fsg-MobileFavoritesSearchPage-back",
  search: "fsg-MobileFavoritesSearchPage-search"
} as const;

export interface MobileFavoritesSearchPageProps {
  open: Readable<boolean>;
  searchInput: Node;
  search: () => void;
  close: () => void;
}

export function MobileFavoritesSearchPage({ open, searchInput, search, close }: MobileFavoritesSearchPageProps): HTMLElement {
  return (
    <section
      className={MobileFavoritesSearchPageClass.root}
      data-open={computed(() => (open.value ? "" : null))}
      aria-hidden={computed(() => (open.value ? null : "true"))}
    >
      <div className={MobileFavoritesSearchPageClass.head} inert={computed(() => !open.value)}>
        <FloatingPill>
          <IconButton className={MobileFavoritesSearchPageClass.back} icon="chevronLeft" label="Back" onClick={close} />
        </FloatingPill>
        <Button className={MobileFavoritesSearchPageClass.search} icon="search" label="Search" onClick={search} />
      </div>
      {searchInput}
    </section>
  );
}
