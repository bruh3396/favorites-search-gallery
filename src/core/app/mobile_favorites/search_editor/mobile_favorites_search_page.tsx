import { Readable, computed } from "@/core/utils/reactive/signal";
import { BackButton } from "@/core/ui/components/mobile/back_button/back_button";
import { Button } from "@/core/ui/components/shared/button/button";
import { h } from "@/core/ui/h/h";

export const MobileFavoritesSearchPageClass = {
  root: "fsg-MobileFavoritesSearchPage",
  head: "fsg-MobileFavoritesSearchPage-head"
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
        <BackButton close={close} />
        <Button icon="search" label="Search" size="large" onClick={search} />
      </div>
      {searchInput}
    </section>
  );
}
