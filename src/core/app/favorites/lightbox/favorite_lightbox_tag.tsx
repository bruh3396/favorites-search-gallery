import { Readable, computed } from "@/core/utils/reactive/signal";
import { ContextMenu } from "@/core/ui/components/context_menu/context_menu";
import { ContextMenuItem } from "@/core/ui/components/context_menu/context_menu_item";
import { h } from "@/core/ui/h/h";

export const FavoriteLightboxTagClass = {
  root: "fsg-FavoriteLightboxTag"
} as const;

const MIDDLE_BUTTON = 1;

export interface FavoriteLightboxTagProps {
  tag: string;
  isFiltered: Readable<boolean>;
  listItems: () => readonly ContextMenuItem[];
  openSearchPage: () => void;
}

export function FavoriteLightboxTag({ tag, isFiltered, listItems, openSearchPage }: FavoriteLightboxTagProps): HTMLElement {
  return h(ContextMenu, {
    target: (
      <button
        type="button"
        className={FavoriteLightboxTagClass.root}
        dataset={{ filtered: computed(() => String(isFiltered.value)) }}
        onAuxclick={(event: MouseEvent) => {
          if (event.button === MIDDLE_BUTTON) {
            event.preventDefault();
            event.stopPropagation();
            openSearchPage();
          }
        }}
      >
        {tag}
      </button>
    ) as HTMLElement,
    opensOn: "clickOrContextmenu",
    listItems
  });
}
