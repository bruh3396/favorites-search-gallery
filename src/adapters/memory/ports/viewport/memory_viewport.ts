import { Size } from "@/core/utils/geometry/size";
import { Viewport } from "@/core/boundary/ports/viewport/viewport";

type OnKeyboardResize = Parameters<Viewport["observeKeyboard"]>[0];

export class MemoryViewport implements Viewport {
  public scrollLocked = false;
  public zoomLocked = false;
  public documentPinned = false;
  public devicePixelRatio = 1;
  public size: Size = { width: 1_024, height: 768 };
  private keyboardHeight = 0;
  private visibleTop = 0;
  private readonly onKeyboardResizes = new Set<OnKeyboardResize>();

  public resizeKeyboard(keyboardHeight: number, visibleTop = 0): void {
    this.keyboardHeight = keyboardHeight;
    this.visibleTop = visibleTop;

    for (const onKeyboardResize of this.onKeyboardResizes) {
      onKeyboardResize(keyboardHeight, visibleTop);
    }
  }

  public observeKeyboard(onKeyboardResize: OnKeyboardResize): () => void {
    this.onKeyboardResizes.add(onKeyboardResize);
    onKeyboardResize(this.keyboardHeight, this.visibleTop);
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
