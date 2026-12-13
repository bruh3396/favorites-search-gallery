import { Viewport } from "@/core/boundary/ports/viewport/viewport";
import { onCleanup } from "@/core/utils/reactive/scope";

const KEYBOARD_HEIGHT_PROPERTY = "--fsg-keyboard-height";
const VISIBLE_TOP_PROPERTY = "--fsg-visible-top";

export interface KeyboardInsetsBinderDependencies {
  viewport: Pick<Viewport, "observeKeyboard">;
}

export function bindKeyboardInsets(element: HTMLElement, { viewport }: KeyboardInsetsBinderDependencies): void {
  onCleanup(viewport.observeKeyboard((keyboardHeight, visibleTop) => {
    element.style.setProperty(KEYBOARD_HEIGHT_PROPERTY, `${keyboardHeight}px`);
    element.style.setProperty(VISIBLE_TOP_PROPERTY, `${visibleTop}px`);
  }));
}
