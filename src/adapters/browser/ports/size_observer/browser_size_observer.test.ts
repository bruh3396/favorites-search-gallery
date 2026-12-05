import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { BrowserSizeObserver } from "@/adapters/browser/ports/size_observer/browser_size_observer";

interface ObservedResize {
  readonly target: Element;
  readonly contentRect: { readonly width: number; readonly height: number };
  readonly devicePixelContentBoxSize?: readonly { readonly inlineSize: number }[];
}

class FakeResizeObserver {
  public static instances: FakeResizeObserver[] = [];

  public readonly observe = vi.fn();
  public readonly unobserve = vi.fn();

  constructor(private readonly callback: ResizeObserverCallback) {
    FakeResizeObserver.instances.push(this);
  }

  public emit(observedResizes: readonly ObservedResize[]): void {
    this.callback(observedResizes as unknown as ResizeObserverEntry[], this as unknown as ResizeObserver);
  }
}

function createTarget(): Element {
  return {} as unknown as Element;
}

describe("BrowserSizeObserver", () => {
  beforeEach(() => {
    FakeResizeObserver.instances = [];
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    vi.stubGlobal("devicePixelRatio", 1);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test("observes elements and reports their content size", () => {
    const element = createTarget();
    const onResize = vi.fn();
    const sizeObserver = new BrowserSizeObserver();
    const fakeResizeObserver = FakeResizeObserver.instances[0];

    sizeObserver.observe(element, onResize);
    fakeResizeObserver.emit([
      { target: element, contentRect: { width: 1_000, height: 500 } },
      { target: createTarget(), contentRect: { width: 1, height: 1 } }
    ]);

    expect(fakeResizeObserver.observe).toHaveBeenCalledWith(element);
    expect(onResize.mock.calls).toEqual([[{ width: 1_000, height: 500, devicePixelWidth: 1_000 }]]);
  });

  test("reports the device pixel width the browser measured", () => {
    const element = createTarget();
    const onResize = vi.fn();
    const sizeObserver = new BrowserSizeObserver();

    sizeObserver.observe(element, onResize);
    FakeResizeObserver.instances[0].emit([{ target: element, contentRect: { width: 1_000, height: 500 }, devicePixelContentBoxSize: [{ inlineSize: 1_501 }] }]);

    expect(onResize).toHaveBeenCalledWith({ width: 1_000, height: 500, devicePixelWidth: 1_501 });
  });

  test("multiplies by the device pixel ratio when the browser measures no device pixels", () => {
    const element = createTarget();
    const onResize = vi.fn();
    const sizeObserver = new BrowserSizeObserver();

    vi.stubGlobal("devicePixelRatio", 2);
    sizeObserver.observe(element, onResize);
    FakeResizeObserver.instances[0].emit([{ target: element, contentRect: { width: 1_000, height: 500 } }]);

    expect(onResize).toHaveBeenCalledWith({ width: 1_000, height: 500, devicePixelWidth: 2_000 });
  });

  test("stops observing an element when its subscription is removed", () => {
    const element = createTarget();
    const onResize = vi.fn();
    const sizeObserver = new BrowserSizeObserver();
    const fakeResizeObserver = FakeResizeObserver.instances[0];

    sizeObserver.observe(element, onResize)();
    fakeResizeObserver.emit([{ target: element, contentRect: { width: 1, height: 1 } }]);

    expect(fakeResizeObserver.unobserve).toHaveBeenCalledWith(element);
    expect(onResize).not.toHaveBeenCalled();
  });

  test("keeps a newer subscription when an older subscription is removed", () => {
    const element = createTarget();
    const onNewResize = vi.fn();
    const sizeObserver = new BrowserSizeObserver();
    const fakeResizeObserver = FakeResizeObserver.instances[0];
    const stopOldSubscription = sizeObserver.observe(element, vi.fn());

    sizeObserver.observe(element, onNewResize);
    stopOldSubscription();
    fakeResizeObserver.emit([{ target: element, contentRect: { width: 2, height: 3 } }]);

    expect(fakeResizeObserver.unobserve).not.toHaveBeenCalled();
    expect(onNewResize).toHaveBeenCalledWith({ width: 2, height: 3, devicePixelWidth: 2 });
  });

  test("reports an element's size to every subscription on it", () => {
    const element = createTarget();
    const onFirstResize = vi.fn();
    const onSecondResize = vi.fn();
    const sizeObserver = new BrowserSizeObserver();

    sizeObserver.observe(element, onFirstResize);
    sizeObserver.observe(element, onSecondResize);
    FakeResizeObserver.instances[0].emit([{ target: element, contentRect: { width: 2, height: 3 } }]);

    expect([onFirstResize.mock.calls, onSecondResize.mock.calls]).toEqual([
      [[{ width: 2, height: 3, devicePixelWidth: 2 }]],
      [[{ width: 2, height: 3, devicePixelWidth: 2 }]]
    ]);
  });

  test("stops observing an element once its last subscription is removed", () => {
    const element = createTarget();
    const sizeObserver = new BrowserSizeObserver();
    const stopFirstSubscription = sizeObserver.observe(element, vi.fn());
    const stopSecondSubscription = sizeObserver.observe(element, vi.fn());

    stopFirstSubscription();
    stopSecondSubscription();
    expect(FakeResizeObserver.instances[0].unobserve).toHaveBeenCalledOnce();
  });
});
