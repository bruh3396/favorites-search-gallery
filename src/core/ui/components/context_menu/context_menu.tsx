import { h, render } from "@/core/ui/h/h";
import { AppRootClass } from "@/core/ui/app_root/app_root";
import { ContextMenuItem } from "@/core/ui/components/context_menu/context_menu_item";
import { ListboxClass } from "@/core/ui/components/listbox/listbox";
import { PopoverClass } from "@/core/ui/components/popover/popover";
import { createIcon } from "@/core/ui/components/icon/icon";
import { onCleanup } from "@/core/utils/reactive/scope";

export const ContextMenuClass = {
  root: "fsg-ContextMenu",
  scrim: "fsg-ContextMenu-scrim",
  heading: "fsg-ContextMenu-heading",
  item: "fsg-ContextMenu-item",
  icon: "fsg-ContextMenu-icon",
  shortcut: "fsg-ContextMenu-shortcut",
  count: "fsg-ContextMenu-count",
  status: "fsg-ContextMenu-status",
  statusIcon: "fsg-ContextMenu-statusIcon"
} as const;

export interface ContextMenuProps {
  target: HTMLElement;
  opensOn?: "contextmenu" | "click" | "clickOrContextmenu";
  readHeading?: (event: MouseEvent) => string;
  listItems: (event: MouseEvent) => readonly ContextMenuItem[];
  onOpenChange?: (isOpen: boolean) => void;
}

type Placement = "above" | "below";

const NO_ITEM = -1;
const ANCHOR_GAP = 4;
const CONTAINED_EVENT_TYPES = ["pointerdown", "mousedown", "wheel"] as const;
const DISMISSING_EVENT_TYPES = ["click", "auxclick", "contextmenu"] as const;

export function ContextMenu({ target, opensOn = "contextmenu", readHeading, listItems, onOpenChange }: ContextMenuProps): HTMLElement {
  const isClickTriggered = opensOn !== "contextmenu";
  const ownerWindow = target.ownerDocument.defaultView;
  let contextMenuItems: readonly ContextMenuItem[] = [];
  let itemElements: HTMLElement[] = [];
  let disposeItemElements: (() => void) | undefined;
  let openingPointer: Pick<MouseEvent, "clientX" | "clientY"> = { clientX: 0, clientY: 0 };
  let activeIndex = NO_ITEM;
  let focusedElement: HTMLElement | null = null;
  const scrim: HTMLElement = <div className={ContextMenuClass.scrim} title="" />;
  const popup: HTMLElement = (
    <ul
      className={`${PopoverClass.root} ${ListboxClass.root} ${ContextMenuClass.root}`}
      title=""
      role="menu"
      tabIndex={-1}
      onKeydown={handleKey}
      onContextmenu={blockEvent}
      onPointerleave={() => activate(NO_ITEM)}
    />
  );

  for (const type of CONTAINED_EVENT_TYPES) {
    scrim.addEventListener(type, blockEvent, { passive: false });
  }

  for (const type of [...CONTAINED_EVENT_TYPES, "click"] as const) {
    popup.addEventListener(type, event => event.stopPropagation());
  }

  for (const type of DISMISSING_EVENT_TYPES) {
    scrim.addEventListener(type, dismiss);
  }

  function blockEvent(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
  }

  function dismiss(event: Event): void {
    blockEvent(event);
    close();
  }

  function handleOutsidePointerdown(event: PointerEvent): void {
    const path = event.composedPath();

    if (!path.includes(popup) && !path.includes(target)) {
      close();
    }
  }

  function activate(index: number): void {
    activeIndex = index;
    itemElements.forEach((itemElement, itemIndex) => (itemElement.dataset.active = String(itemIndex === index)));
    popup.ariaActiveDescendantElement = itemElements[index] ?? null;
  }

  function createItemElement(
    { label, icon, shortcut, count, status, checked, disabled = false, startsGroup = false }: ContextMenuItem,
    index: number
  ): HTMLElement {
    const itemElement = target.ownerDocument.createElement("li");

    itemElement.className = `${ListboxClass.option} ${ContextMenuClass.item}`;
    itemElement.setAttribute("role", checked === undefined ? "menuitem" : "menuitemcheckbox");
    itemElement.dataset.startsGroup = String(startsGroup);

    if (checked !== undefined) {
      itemElement.setAttribute("aria-checked", String(checked));
    }

    if (disabled) {
      itemElement.setAttribute("aria-disabled", "true");
    }

    if (icon !== undefined) {
      itemElement.append(createIcon(icon, ContextMenuClass.icon));
    }
    itemElement.append(label);

    if (status !== undefined) {
      itemElement.append(<span className={ContextMenuClass.status}>{createIcon("check", ContextMenuClass.statusIcon)}{status}</span>);
    } else if (count !== undefined) {
      itemElement.append(<span className={ContextMenuClass.count}>{count.toLocaleString()}</span>);
    }

    if (shortcut !== undefined) {
      itemElement.append(<span className={ContextMenuClass.shortcut} aria-hidden="true">{shortcut}</span>);
    }
    itemElement.addEventListener("pointermove", () => {
      if (activeIndex !== index) {
        activate(index);
      }
    });
    itemElement.addEventListener("click", () => choose(index));
    return itemElement;
  }

  function createHeadingElement(heading: string): HTMLElement {
    const headingElement = target.ownerDocument.createElement("li");

    headingElement.className = ContextMenuClass.heading;
    headingElement.setAttribute("role", "presentation");
    headingElement.textContent = heading;
    return headingElement;
  }

  function placePopup(): void {
    popup.dataset.placement = isClickTriggered ? placeUnderAnchor(popup, target) : placeAtPointer(popup, openingPointer);
  }

  function show(event: MouseEvent): void {
    close();
    contextMenuItems = listItems(event);

    if (contextMenuItems.length === 0) {
      return;
    }
    event.preventDefault();
    focusedElement = isClickTriggered ? target : (target.getRootNode() as Document | ShadowRoot).activeElement as HTMLElement | null;
    ({ result: itemElements, dispose: disposeItemElements } = render(target.ownerDocument, () => contextMenuItems.map(createItemElement)));
    popup.replaceChildren(...itemElements);

    if (readHeading !== undefined) {
      popup.prepend(createHeadingElement(readHeading(event)));
    }

    if (isClickTriggered) {
      target.after(popup);
      target.setAttribute("aria-expanded", "true");
      target.ownerDocument.addEventListener("pointerdown", handleOutsidePointerdown, { capture: true });
    } else {
      findMenuLayer(target).append(scrim, popup);
      openingPointer = event;
    }
    placePopup();
    ownerWindow?.addEventListener("resize", placePopup);
    ownerWindow?.addEventListener("blur", close);
    activate(isClickTriggered && event.detail === 0 ? step(NO_ITEM, 1) : NO_ITEM);
    popup.focus();
    onOpenChange?.(true);
  }

  function close(): void {
    if (!popup.isConnected) {
      return;
    }
    scrim.remove();
    popup.remove();
    disposeItemElements?.();

    if (isClickTriggered) {
      target.setAttribute("aria-expanded", "false");
      target.ownerDocument.removeEventListener("pointerdown", handleOutsidePointerdown, { capture: true });
    }
    ownerWindow?.removeEventListener("resize", placePopup);
    ownerWindow?.removeEventListener("blur", close);
    activate(NO_ITEM);
    focusedElement?.focus();
    focusedElement = null;
    onOpenChange?.(false);
  }

  function choose(index: number): void {
    if (contextMenuItems[index].disabled === true) {
      return;
    }
    close();
    contextMenuItems[index].onChoose();
  }

  function step(from: number, offset: number): number {
    for (let count = 1; count <= contextMenuItems.length; count += 1) {
      const index = (from + (offset * count) + contextMenuItems.length) % contextMenuItems.length;

      if (contextMenuItems[index].disabled !== true) {
        return index;
      }
    }
    return NO_ITEM;
  }

  function handleKey(event: KeyboardEvent): void {
    event.stopPropagation();
    const moves: Readonly<Record<string, () => number>> = {
      ArrowDown: () => step(activeIndex === NO_ITEM ? -1 : activeIndex, 1),
      ArrowUp: () => step(activeIndex === NO_ITEM ? contextMenuItems.length : activeIndex, -1),
      Home: () => step(-1, 1),
      End: () => step(contextMenuItems.length, -1)
    };
    const move = moves[event.key];

    if (move !== undefined) {
      event.preventDefault();
      activate(move());
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();

      if (activeIndex !== NO_ITEM) {
        choose(activeIndex);
      }
    } else if (event.key === "Escape") {
      event.preventDefault();
      close();
    } else if (event.key === "Tab") {
      event.preventDefault();
      close();
    }
  }

  if (isClickTriggered) {
    target.setAttribute("aria-haspopup", "menu");
    target.setAttribute("aria-expanded", "false");
    target.addEventListener("click", event => (popup.isConnected ? close() : show(event)));

    if (opensOn === "clickOrContextmenu") {
      target.addEventListener("contextmenu", event => {
        if (popup.isConnected) {
          event.preventDefault();
          close();
        } else {
          show(event);
        }
      });
    }
  } else {
    target.addEventListener("contextmenu", show);
  }
  onCleanup(close);
  return target;
}

function findMenuLayer(target: HTMLElement): ParentNode {
  const layer = target.closest<HTMLElement>(`dialog[open], .${AppRootClass.root}`);

  if (layer !== null) {
    return layer;
  }
  const rootNode = target.getRootNode();
  return rootNode === target.ownerDocument ? target.ownerDocument.body : rootNode as ParentNode;
}

function readViewport(popup: HTMLElement): { zoom: number; width: number; height: number } {
  const zoom = popup.currentCSSZoom ?? 1;
  const { clientWidth, clientHeight } = popup.ownerDocument.documentElement;
  return { zoom, width: clientWidth / zoom, height: clientHeight / zoom };
}

function placeAtPointer(popup: HTMLElement, pointer: Pick<MouseEvent, "clientX" | "clientY">): Placement {
  const { zoom, width, height } = readViewport(popup);
  const [x, y] = [pointer.clientX / zoom, pointer.clientY / zoom];
  const { offsetWidth, offsetHeight } = popup;
  const placement = y + offsetHeight > height ? "above" : "below";

  popup.style.left = `${Math.max(x + offsetWidth > width ? x - offsetWidth : x, 0)}px`;
  popup.style.top = `${Math.max(placement === "above" ? y - offsetHeight : y, 0)}px`;
  return placement;
}

function placeUnderAnchor(popup: HTMLElement, anchor: HTMLElement): Placement {
  const { zoom, width, height } = readViewport(popup);
  const anchorRect = anchor.getBoundingClientRect();
  const [left, top, right, bottom] = [anchorRect.left / zoom, anchorRect.top / zoom, anchorRect.right / zoom, anchorRect.bottom / zoom];
  const { offsetWidth, offsetHeight } = popup;
  const below = bottom + ANCHOR_GAP;
  const above = top - ANCHOR_GAP - offsetHeight;
  const isStartFitting = left + offsetWidth <= width;
  const placement = below + offsetHeight > height && above >= 0 ? "above" : "below";

  popup.style.left = `${Math.max(Math.min(isStartFitting ? left : right - offsetWidth, width - offsetWidth), 0)}px`;
  popup.style.top = `${Math.max(placement === "above" ? above : below, 0)}px`;
  return placement;
}
