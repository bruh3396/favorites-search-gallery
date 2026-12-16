import { Readable, effect, untracked } from "@/core/utils/reactive/signal";
import { h, render } from "@/core/ui/h/h";
import { AnchoredMenuAnchor } from "@/core/ui/components/mobile/anchored_menu/anchored_menu_anchor";
import { AnchoredMenuItem } from "@/core/ui/components/mobile/anchored_menu/anchored_menu_item";
import { createIcon } from "@/core/ui/components/shared/icon/icon";
import { onCleanup } from "@/core/utils/reactive/scope";

export const AnchoredMenuClass = {
  root: "fsg-AnchoredMenu",
  scrim: "fsg-AnchoredMenu-scrim",
  item: "fsg-AnchoredMenu-item",
  icon: "fsg-AnchoredMenu-icon",
  label: "fsg-AnchoredMenu-label",
  detail: "fsg-AnchoredMenu-detail"
} as const;

const ANCHOR_GAP = 6;
const ANCHOR_INDENT = 12;
const EDGE_MARGIN = 20;

export interface AnchoredMenuProps {
  anchoredMenuAnchor: Readable<AnchoredMenuAnchor | null>;
  close: () => void;
}

export function AnchoredMenu({ anchoredMenuAnchor, close }: AnchoredMenuProps): HTMLElement {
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
        disabled={anchoredMenuItem.disabled === true}
        data-destructive={anchoredMenuItem.destructive === true ? "" : null}
        data-starts-group={anchoredMenuItem.startsGroup === true ? "" : null}
        onClick={() => {
          close();
          anchoredMenuItem.onChoose();
        }}
      >
        {anchoredMenuItem.icon !== undefined && createIcon(anchoredMenuItem.icon, AnchoredMenuClass.icon)}
        <span className={AnchoredMenuClass.label}>{anchoredMenuItem.label}</span>
        {anchoredMenuItem.status !== undefined && <span className={AnchoredMenuClass.detail}>{anchoredMenuItem.status}</span>}
        {anchoredMenuItem.count !== undefined && <span className={AnchoredMenuClass.detail}>{anchoredMenuItem.count.toLocaleString()}</span>}
      </button>
    );
  }

  function show({ element: anchorElement, listItems }: AnchoredMenuAnchor): void {
    const { result: itemElements, dispose } = render(anchorElement.ownerDocument, () => listItems().map(renderItem));

    disposeItemElements = dispose;
    popup.replaceChildren(...itemElements);
    scrim.showPopover();
    popup.style.maxHeight = "";
    popup.showPopover();
    const anchorRect = anchorElement.getBoundingClientRect();
    const { clientWidth, clientHeight } = popup.ownerDocument.documentElement;
    const below = anchorRect.bottom + ANCHOR_GAP;
    const above = anchorRect.top - ANCHOR_GAP;
    const roomBelow = clientHeight - EDGE_MARGIN - below;
    const roomAbove = above - EDGE_MARGIN;
    const isBelow = popup.offsetHeight <= roomBelow || roomBelow >= roomAbove;

    popup.style.maxHeight = `${Math.max(0, isBelow ? roomBelow : roomAbove)}px`;
    const startLeft = anchorRect.left + ANCHOR_INDENT;
    const isStart = startLeft + popup.offsetWidth <= clientWidth - EDGE_MARGIN;
    const left = isStart ? startLeft : anchorRect.right - ANCHOR_INDENT - popup.offsetWidth;

    popup.style.left = `${Math.max(EDGE_MARGIN, Math.min(left, clientWidth - EDGE_MARGIN - popup.offsetWidth))}px`;
    popup.style.top = `${isBelow ? below : above - popup.offsetHeight}px`;
    popup.dataset.placement = isBelow ? "below" : "above";
    popup.dataset.align = isStart ? "start" : "end";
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
    const currentAnchoredMenuAnchor = anchoredMenuAnchor.value;

    hide();

    if (currentAnchoredMenuAnchor !== null) {
      untracked(() => show(currentAnchoredMenuAnchor));
    }
  });
  onCleanup(hide);
  return root;
}
