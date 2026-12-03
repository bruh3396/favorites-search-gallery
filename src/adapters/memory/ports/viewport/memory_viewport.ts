import { Size } from "@/core/utils/geometry/size";
import { Viewport } from "@/core/boundary/ports/viewport/viewport";

export class MemoryViewport implements Viewport {
  public scrollLocked = false;
  public zoomLocked = false;
  public documentPinned = false;
  public devicePixelRatio = 1;
  public size: Size = { width: 1_024, height: 768 };
  private keyboardHeight = 0;
  private readonly onKeyboardResizes = new Set<(keyboardHeight: number) => void>();

  public resizeKeyboard(keyboardHeight: number): void {
    this.keyboardHeight = keyboardHeight;

    for (const onKeyboardResize of this.onKeyboardResizes) {
      onKeyboardResize(keyboardHeight);
    }
  }

  public observeKeyboard(onKeyboardResize: (keyboardHeight: number) => void): () => void {
    this.onKeyboardResizes.add(onKeyboardResize);
    onKeyboardResize(this.keyboardHeight);
    return () => this.onKeyboardResizes.delete(onKeyboardResize);
  }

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
