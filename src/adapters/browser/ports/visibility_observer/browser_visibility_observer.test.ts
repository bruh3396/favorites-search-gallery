import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { BrowserVisibilityObserver } from "@/adapters/browser/ports/visibility_observer/browser_visibility_observer";

type ObservedIntersection = Pick<IntersectionObserverEntry, "target" | "isIntersecting" | "intersectionRatio">;

const ROOT_MARGIN = "0px 0px 100% 0px";

class FakeIntersectionObserver {
  public static instances: FakeIntersectionObserver[] = [];

  public readonly observe = vi.fn();
  public readonly unobserve = vi.fn();

  constructor(private readonly callback: IntersectionObserverCallback, public readonly options: IntersectionObserverInit) {
    FakeIntersectionObserver.instances.push(this);
  }

  public emit(observedIntersections: readonly ObservedIntersection[]): void {
    this.callback(observedIntersections as IntersectionObserverEntry[], this as unknown as IntersectionObserver);
  }
}

function createTarget(): Element {
  return {} as unknown as Element;
}

function createVisibilityObserver(): BrowserVisibilityObserver {
  return new BrowserVisibilityObserver({ rootMargin: ROOT_MARGIN });
}

describe("BrowserVisibilityObserver", () => {
  beforeEach(() => {
    FakeIntersectionObserver.instances = [];
    vi.stubGlobal("IntersectionObserver", FakeIntersectionObserver);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test("observes elements and reports their intersection state", () => {
    const element = createTarget();
    const unrelatedElement = createTarget();
    const onVisibilityChange = vi.fn();
    const visibilityObserver = createVisibilityObserver();

    visibilityObserver.observe(element, null, onVisibilityChange);
    const fakeIntersectionObserver = FakeIntersectionObserver.instances[0];

    fakeIntersectionObserver.emit([
      { target: element, isIntersecting: true, intersectionRatio: 0.5 },
      { target: element, isIntersecting: false, intersectionRatio: 0.5 },
      { target: element, isIntersecting: true, intersectionRatio: 0 },
      { target: unrelatedElement, isIntersecting: true, intersectionRatio: 1 }
    ]);

    expect(fakeIntersectionObserver.observe).toHaveBeenCalledWith(element);
    expect(onVisibilityChange.mock.calls).toEqual([[true], [false], [false]]);
  });

  test("watches within the scroll container, widened by the configured margin", () => {
    const scrollContainer = createTarget();

    createVisibilityObserver().observe(createTarget(), scrollContainer, vi.fn());

    expect(FakeIntersectionObserver.instances.map(({ options }) => options)).toEqual([{ root: scrollContainer, rootMargin: ROOT_MARGIN }]);
  });

  test("watches the viewport when there is no scroll container", () => {
    createVisibilityObserver().observe(createTarget(), null, vi.fn());

    expect(FakeIntersectionObserver.instances.map(({ options }) => options)).toEqual([{ root: null, rootMargin: ROOT_MARGIN }]);
  });

  test("shares one intersection observer per scroll container", () => {
    const scrollContainer = createTarget();
    const otherScrollContainer = createTarget();
    const visibilityObserver = createVisibilityObserver();

    visibilityObserver.observe(createTarget(), scrollContainer, vi.fn());
    visibilityObserver.observe(createTarget(), scrollContainer, vi.fn());
    visibilityObserver.observe(createTarget(), otherScrollContainer, vi.fn());

    expect(FakeIntersectionObserver.instances.map(({ options }) => options.root)).toEqual([scrollContainer, otherScrollContainer]);
  });

  test("stops observing an element when its subscription is removed", () => {
    const element = createTarget();
    const onVisibilityChange = vi.fn();
    const stopObserving = createVisibilityObserver().observe(element, null, onVisibilityChange);
    const fakeIntersectionObserver = FakeIntersectionObserver.instances[0];

    stopObserving();
    fakeIntersectionObserver.emit([{ target: element, isIntersecting: true, intersectionRatio: 1 }]);

    expect(fakeIntersectionObserver.unobserve).toHaveBeenCalledWith(element);
    expect(onVisibilityChange).not.toHaveBeenCalled();
  });

  test("keeps a newer subscription when an older subscription is removed", () => {
    const element = createTarget();
    const onOldVisibilityChange = vi.fn();
    const onNewVisibilityChange = vi.fn();
    const visibilityObserver = createVisibilityObserver();
    const stopOldSubscription = visibilityObserver.observe(element, null, onOldVisibilityChange);
    const stopNewSubscription = visibilityObserver.observe(element, null, onNewVisibilityChange);
    const fakeIntersectionObserver = FakeIntersectionObserver.instances[0];

    stopOldSubscription();
    fakeIntersectionObserver.emit([{ target: element, isIntersecting: true, intersectionRatio: 1 }]);

    expect(fakeIntersectionObserver.unobserve).not.toHaveBeenCalled();
    expect(onOldVisibilityChange).not.toHaveBeenCalled();
    expect(onNewVisibilityChange).toHaveBeenCalledWith(true);

    stopNewSubscription();

    expect(fakeIntersectionObserver.unobserve).toHaveBeenCalledWith(element);
  });
});
