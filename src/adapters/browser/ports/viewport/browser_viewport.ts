import { Size } from "@/core/utils/geometry/size";
import { Viewport } from "@/core/boundary/ports/viewport/viewport";

const LOCKED_VIEWPORT = "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no";

export class BrowserViewport implements Viewport {
  public lockScroll(): void {
    this.scroller().style.overflowY = "hidden";
  }

  public unlockScroll(): void {
    this.scroller().style.overflowY = "";
  }

  public lockZoom(): void {
    const existing = document.querySelector<HTMLMetaElement>("meta[name=viewport]");
    const meta = existing ?? document.createElement("meta");

    meta.name = "viewport";
    meta.content = LOCKED_VIEWPORT;

    if (existing === null) {
      document.head.appendChild(meta);
    }
  }

  public pinDocument(): void {
    for (const element of [document.documentElement, document.body]) {
      element.style.overflow = "hidden";
      element.style.overscrollBehavior = "none";
    }
    document.body.style.position = "fixed";
    document.body.style.inset = "0";
    document.addEventListener("gesturestart", event => event.preventDefault());
  }

  public observeKeyboard(onKeyboardResize: (keyboardHeight: number) => void): () => void {
    // Typed as never undefined, but browsers without the API lack the property
    const visualViewport = window.visualViewport as VisualViewport | null | undefined;

    if (visualViewport === null || visualViewport === undefined) {
      return () => undefined;
    }
    const reportKeyboardHeight = (): void => onKeyboardResize(Math.max(0, innerHeight - (visualViewport.height + visualViewport.offsetTop)));

    reportKeyboardHeight();
    visualViewport.addEventListener("resize", reportKeyboardHeight);
    visualViewport.addEventListener("scroll", reportKeyboardHeight);
    return () => {
      visualViewport.removeEventListener("resize", reportKeyboardHeight);
      visualViewport.removeEventListener("scroll", reportKeyboardHeight);
    };
  }

  public readDevicePixelRatio(): number {
    return devicePixelRatio;
  }

  public readSize(): Size {
    return { width: innerWidth, height: innerHeight };
  }

  private scroller(): HTMLElement {
    const scroller = document.scrollingElement;
    return scroller instanceof HTMLElement ? scroller : document.documentElement;
  }
}
