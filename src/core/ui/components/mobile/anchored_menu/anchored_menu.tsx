import { Readable, effect } from "@/core/utils/reactive/signal";
import { h, render } from "@/core/ui/h/h";
import { AnchoredMenuItem } from "@/core/ui/components/mobile/anchored_menu/anchored_menu_item";
import { createIcon } from "@/core/ui/components/shared/icon/icon";
import { onCleanup } from "@/core/utils/reactive/scope";

export const AnchoredMenuClass = {
  root: "fsg-AnchoredMenu",
  scrim: "fsg-AnchoredMenu-scrim",
  item: "fsg-AnchoredMenu-item",
  icon: "fsg-AnchoredMenu-icon"
} as const;

const ANCHOR_GAP = 6;
const ANCHOR_INDENT = 12;
const EDGE_MARGIN = 20;

export interface AnchoredMenuProps {
  anchor: Readable<HTMLElement | null>;
  anchoredMenuItems: Readable<readonly AnchoredMenuItem[]>;
  close: () => void;
}

export function AnchoredMenu({ anchor, anchoredMenuItems, close }: AnchoredMenuProps): HTMLElement {
  const scrim: HTMLElement = <div className={AnchoredMenuClass.scrim} onClick={close} />;
  const popup: HTMLElement = <div className={AnchoredMenuClass.root} role="menu" />;
  const root: HTMLElement = <div>{scrim}{popup}</div>;
  let disposeItemElements: (() => void) | undefined;

  function renderItem(anchoredMenuItem: AnchoredMenuItem): HTMLElement {
    return (
      <button
        type="button"
        className={AnchoredMenuClass.item}
        role="menuitem"
        data-destructive={anchoredMenuItem.destructive === true ? "" : null}
        onClick={() => {
          close();
          anchoredMenuItem.onChoose();
        }}
      >
        {anchoredMenuItem.icon !== undefined && createIcon(anchoredMenuItem.icon, AnchoredMenuClass.icon)}
        {anchoredMenuItem.label}
      </button>
    );
  }

  function show(anchorElement: HTMLElement): void {
    const { result: itemElements, dispose } = render(anchorElement.ownerDocument, () => anchoredMenuItems.peek().map(renderItem));

    disposeItemElements = dispose;
    popup.replaceChildren(...itemElements);
    scrim.showPopover();
    popup.showPopover();
    const anchorRect = anchorElement.getBoundingClientRect();
    const below = anchorRect.bottom + ANCHOR_GAP;
    const isBelow = below + popup.offsetHeight < popup.ownerDocument.documentElement.clientHeight - EDGE_MARGIN;

    popup.style.left = `${anchorRect.left + ANCHOR_INDENT}px`;
    popup.style.top = `${isBelow ? below : anchorRect.top - ANCHOR_GAP - popup.offsetHeight}px`;
    popup.dataset.placement = isBelow ? "below" : "above";
  }

  function hide(): void {
    if (disposeItemElements === undefined) {
      return;
    }
    disposeItemElements();
    disposeItemElements = undefined;
    popup.replaceChildren();
    popup.hidePopover();
    scrim.hidePopover();
  }

  scrim.popover = "manual";
  popup.popover = "manual";
  effect(() => {
    const anchorElement = anchor.value;

    hide();

    if (anchorElement !== null) {
      show(anchorElement);
    }
  });
  onCleanup(hide);
  return root;
}
