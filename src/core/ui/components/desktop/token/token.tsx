import { Readable, computed } from "@/core/utils/reactive/signal";
import { ContextMenu } from "@/core/ui/components/shared/context_menu/context_menu";
import { ContextMenuItem } from "@/core/ui/components/shared/context_menu/context_menu_item";
import { h } from "@/core/ui/h/h";

export const TokenClass = {
  root: "fsg-Token"
} as const;

const MIDDLE_BUTTON = 1;

export interface TokenProps {
  label: string;
  selected?: Readable<boolean>;
  listItems: () => readonly ContextMenuItem[];
  onMiddleClick?: () => void;
}

export function Token({ label, selected, listItems, onMiddleClick }: TokenProps): HTMLElement {
  return h(ContextMenu, {
    target: (
      <button
        type="button"
        className={TokenClass.root}
        dataset={{ selected: computed(() => String(selected?.value ?? false)) }}
        onAuxclick={(event: MouseEvent) => {
          if (onMiddleClick !== undefined && event.button === MIDDLE_BUTTON) {
            event.preventDefault();
            event.stopPropagation();
            onMiddleClick();
          }
        }}
      >
        {label}
      </button>
    ) as HTMLElement,
    opensOn: "clickOrContextmenu",
    listItems
  });
}
