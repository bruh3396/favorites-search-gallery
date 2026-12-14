import { Mock, describe, expect, test, vi } from "vitest";
import { FullscreenToggle } from "@/core/features/lightbox/desktop/fullscreen_toggle";
import { createScope } from "@/core/utils/reactive/scope";

class FakeDocument extends EventTarget {
  public fullscreenElement: Element | null = null;
  public readonly exitFullscreen = vi.fn(() => Promise.resolve());

  public changeFullscreenElement(element: Element | null): void {
    this.fullscreenElement = element;
    this.dispatchEvent(new Event("fullscreenchange"));
  }
}

function createFullscreenToggle(fakeDocument: FakeDocument, requestFullscreen: () => Promise<void>): FullscreenToggle {
  return new FullscreenToggle({ ownerDocument: fakeDocument as unknown as Document, requestFullscreen });
}

function setup(): {
  fullscreenToggle: FullscreenToggle;
  fakeDocument: FakeDocument;
  requestFullscreen: Mock<() => Promise<void>>;
  dispose: () => void;
} {
  const fakeDocument = new FakeDocument();
  const requestFullscreen = vi.fn(() => Promise.resolve());
  const { result: fullscreenToggle, dispose } = createScope(() => createFullscreenToggle(fakeDocument, requestFullscreen));
  return { fullscreenToggle, fakeDocument, requestFullscreen, dispose };
}

describe("FullscreenToggle", () => {
  test("starts in fullscreen when the document already is", () => {
    const fakeDocument = new FakeDocument();

    fakeDocument.fullscreenElement = document.createElement("div");
    expect(createFullscreenToggle(fakeDocument, () => Promise.resolve()).inFullscreen.value).toBe(true);
  });

  test("follows the document's fullscreen changes", () => {
    const { fullscreenToggle, fakeDocument } = setup();

    expect(fullscreenToggle.inFullscreen.value).toBe(false);
    fakeDocument.changeFullscreenElement(document.createElement("div"));
    expect(fullscreenToggle.inFullscreen.value).toBe(true);
    fakeDocument.changeFullscreenElement(null);
    expect(fullscreenToggle.inFullscreen.value).toBe(false);
  });

  test("stops following once its scope is disposed", () => {
    const { fullscreenToggle, fakeDocument, dispose } = setup();

    dispose();
    fakeDocument.changeFullscreenElement(document.createElement("div"));
    expect(fullscreenToggle.inFullscreen.value).toBe(false);
  });

  describe("toggle", () => {
    test("enters fullscreen when not in it", () => {
      const { fullscreenToggle, requestFullscreen } = setup();

      fullscreenToggle.toggle();
      expect(requestFullscreen).toHaveBeenCalledOnce();
    });

    test("exits fullscreen when in it", () => {
      const { fullscreenToggle, fakeDocument, requestFullscreen } = setup();

      fakeDocument.changeFullscreenElement(document.createElement("div"));
      fullscreenToggle.toggle();
      expect(fakeDocument.exitFullscreen).toHaveBeenCalledOnce();
      expect(requestFullscreen).not.toHaveBeenCalled();
    });
  });

  describe("exit", () => {
    test("does nothing when not in fullscreen", () => {
      const { fullscreenToggle, fakeDocument } = setup();

      fullscreenToggle.exit();
      expect(fakeDocument.exitFullscreen).not.toHaveBeenCalled();
    });
  });
});
