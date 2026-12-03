import { Size } from "@/core/utils/geometry/size";

export interface Viewport {
  lockScroll: () => void;
  unlockScroll: () => void;
  lockZoom: () => void;
  pinDocument: () => void;
  observeKeyboard: (onKeyboardResize: (keyboardHeight: number) => void) => () => void;
  readDevicePixelRatio: () => number;
  readSize: () => Size;
}
