import { Viewport } from "@/core/boundary/ports/viewport/viewport";
import { onCleanup } from "@/core/utils/reactive/scope";

const KEYBOARD_HEIGHT_PROPERTY = "--fsg-keyboard-height";

export interface KeyboardHeightBinderDependencies {
  viewport: Pick<Viewport, "observeKeyboard">;
}

export function bindKeyboardHeight(element: HTMLElement, { viewport }: KeyboardHeightBinderDependencies): void {
  onCleanup(viewport.observeKeyboard(keyboardHeight => element.style.setProperty(KEYBOARD_HEIGHT_PROPERTY, `${keyboardHeight}px`)));
}
