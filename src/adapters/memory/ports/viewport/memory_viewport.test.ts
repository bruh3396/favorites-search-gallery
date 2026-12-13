import { describe, expect, test } from "vitest";
import { MemoryViewport } from "@/adapters/memory/ports/viewport/memory_viewport";

describe("MemoryViewport", () => {
  test("remembers zoom being locked", () => {
    const viewport = new MemoryViewport();

    expect(viewport.zoomLocked).toBe(false);
    viewport.lockZoom();
    expect(viewport.zoomLocked).toBe(true);
  });

  test("remembers the document being pinned", () => {
    const viewport = new MemoryViewport();

    expect(viewport.documentPinned).toBe(false);
    viewport.pinDocument();
    expect(viewport.documentPinned).toBe(true);
  });

  test("remembers whether scrolling is locked", () => {
    const viewport = new MemoryViewport();

    expect(viewport.scrollLocked).toBe(false);
    viewport.lockScroll();
    expect(viewport.scrollLocked).toBe(true);
    viewport.unlockScroll();
    expect(viewport.scrollLocked).toBe(false);
  });

  test("reports the keyboard's height and the visible top when observed and on every resize until unobserved", () => {
    const viewport = new MemoryViewport();
    const reports: number[][] = [];
    const stopObserving = viewport.observeKeyboard((keyboardHeight, visibleTop) => reports.push([keyboardHeight, visibleTop]));

    viewport.resizeKeyboard(300, 40);
    stopObserving();
    viewport.resizeKeyboard(0);
    expect(reports).toEqual([[0, 0], [300, 40]]);
  });

  test("reads back the device pixel ratio it was given", () => {
    const viewport = new MemoryViewport();

    expect(viewport.readDevicePixelRatio()).toBe(1);
    viewport.devicePixelRatio = 2;
    expect(viewport.readDevicePixelRatio()).toBe(2);
  });

  test("reads back the size it was given", () => {
    const viewport = new MemoryViewport();

    viewport.size = { width: 800, height: 600 };
    expect(viewport.readSize()).toEqual({ width: 800, height: 600 });
  });
});
