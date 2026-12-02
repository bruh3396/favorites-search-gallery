import { Size } from "@/core/utils/geometry/size";
import { Viewport } from "@/core/boundary/ports/viewport/viewport";

export class MemoryViewport implements Viewport {
  public scrollLocked = false;
  public zoomLocked = false;
  public documentPinned = false;
  public devicePixelRatio = 1;
  public size: Size = { width: 1_024, height: 768 };

  public lockScroll(): void {
    this.scrollLocked = true;
  }

  public unlockScroll(): void {
    this.scrollLocked = false;
  }

  public lockZoom(): void {
    this.zoomLocked = true;
  }

  public pinDocument(): void {
    this.documentPinned = true;
  }

  public readDevicePixelRatio(): number {
    return this.devicePixelRatio;
  }

  public readSize(): Size {
    return this.size;
  }
}
