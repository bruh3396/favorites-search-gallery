import { Size } from "@/core/utils/geometry/size";

export interface Viewport {
  lockScroll: () => void;
  unlockScroll: () => void;
  lockZoom: () => void;
  readDevicePixelRatio: () => number;
  readSize: () => Size;
}
