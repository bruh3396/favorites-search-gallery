import { Readable, computed } from "@/core/utils/reactive/signal";
import { BackButton } from "@/core/ui/components/mobile/back_button/back_button";
import { Button } from "@/core/ui/components/shared/button/button";
import { h } from "@/core/ui/h/h";

export const MobileSearchPageClass = {
  root: "fsg-MobileSearchPage",
  head: "fsg-MobileSearchPage-head"
} as const;

export interface MobileSearchPageProps {
  open: Readable<boolean>;
  searchInput: Node;
  search: () => void;
  close: () => void;
}

export function MobileSearchPage({ open, searchInput, search, close }: MobileSearchPageProps): HTMLElement {
  return (
    <section
      className={MobileSearchPageClass.root}
      data-open={computed(() => (open.value ? "" : null))}
      aria-hidden={computed(() => (open.value ? null : "true"))}
    >
      <div className={MobileSearchPageClass.head} inert={computed(() => !open.value)}>
        <BackButton close={close} />
        <Button icon="search" label="Search" size="large" onClick={search} />
      </div>
      {searchInput}
    </section>
  );
}
