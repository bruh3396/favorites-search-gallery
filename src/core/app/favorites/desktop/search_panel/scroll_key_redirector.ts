const SCROLL_KEYS: ReadonlySet<string> = new Set(["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"]);
const KEYBOARD_OWNER_SELECTOR = "input, textarea, select, dialog[open], [popover]";

export function redirectScrollKeys(scroller: HTMLElement): () => void {
  const listener = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || !SCROLL_KEYS.has(event.key) || event.ctrlKey || event.altKey || event.metaKey) {
      return;
    }

    if (event.composedPath().some(eventTarget => eventTarget === scroller || isKeyboardOwner(eventTarget))) {
      return;
    }
    scroller.focus({ preventScroll: true });
  };
  const { ownerDocument } = scroller;

  ownerDocument.addEventListener("keydown", listener);
  return () => ownerDocument.removeEventListener("keydown", listener);
}

function isKeyboardOwner(eventTarget: EventTarget): boolean {
  if (!(eventTarget instanceof HTMLElement)) {
    return false;
  }

  if (eventTarget.isContentEditable || eventTarget.matches(KEYBOARD_OWNER_SELECTOR)) {
    return true;
  }
  const { overflowY } = getComputedStyle(eventTarget);
  return (overflowY === "auto" || overflowY === "scroll") && eventTarget.scrollHeight > eventTarget.clientHeight;
}
