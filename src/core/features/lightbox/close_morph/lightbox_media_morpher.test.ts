import { afterEach, describe, expect, onTestFinished, test, vi } from "vitest";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { doNothing } from "@/core/utils/function/function_utilities";
import { flushMicrotasks } from "@/testing/microtask_utilities";
import { morphLightboxMedia } from "@/core/features/lightbox/close_morph/lightbox_media_morpher";

const MORPH_DURATION = 250;
const LOCATE_FRAME_LIMIT = 2;

interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface Frames {
  scheduler: MemoryScheduler;
  runFrame: (time: number) => void;
}

function createFrames(): Frames {
  const scheduler = new MemoryScheduler();
  return {
    scheduler,
    runFrame: (time): void => {
      scheduler.advance(time - scheduler.now());
      scheduler.runFrame();
    }
  };
}

function createMorph(scheduler: MemoryScheduler, duration = MORPH_DURATION): Parameters<typeof morphLightboxMedia>[1] {
  return { duration, pixelRatio: 1, locateFrameLimit: LOCATE_FRAME_LIMIT, scheduler };
}

function createLightboxMediaMorphHandoff(locate: () => Element | undefined, close: () => void = doNothing): Parameters<typeof morphLightboxMedia>[2] {
  return { close, locate };
}

function moveTo(element: Element, rect: Rect): void {
  vi.spyOn(element, "getBoundingClientRect").mockReturnValue({ ...rect, x: rect.left, y: rect.top, right: 0, bottom: 0, toJSON: () => rect });
}

function createSource(): HTMLCanvasElement {
  const source = document.createElement("canvas");

  source.width = 600;
  source.height = 600;
  moveTo(source, { left: 10, top: 20, width: 300, height: 400 });
  return source;
}

function createTarget(): HTMLElement {
  const target = document.createElement("div");

  moveTo(target, { left: 50, top: 60, width: 100, height: 120 });
  document.body.append(target);
  onTestFinished(() => target.remove());
  return target;
}

function findStandIn(): HTMLCanvasElement | null {
  return document.body.querySelector<HTMLCanvasElement>(":scope > canvas");
}

function readVisibleBox(element: HTMLElement): number[] {
  const [left, top, width, height] = ["left", "top", "width", "height"].map(property => parseFloat(element.style.getPropertyValue(property)));
  const [translateX, translateY, scale] = (/translate\((\S+)px, (\S+)px\) scale\((\S+)\)/).exec(element.style.transform)!.slice(1).map(Number);
  const [insetTop, insetRight, insetBottom, insetLeft] = (/inset\((\S+)px (\S+)px (\S+)px (\S+)px/).exec(element.style.clipPath)!.slice(1).map(Number);
  const box = [
    left + translateX + (insetLeft * scale),
    top + translateY + (insetTop * scale),
    (width - insetLeft - insetRight) * scale,
    (height - insetTop - insetBottom) * scale
  ];
  return box.map(value => Math.round(value * 1_000) / 1_000);
}

afterEach(() => {
  findStandIn()?.remove();
  vi.restoreAllMocks();
});

describe("morphLightboxMedia", () => {
  test("covers the source's drawn media with a stand-in before the page changes", () => {
    const { scheduler } = createFrames();
    const target = createTarget();
    let standIn: HTMLCanvasElement | null = null;

    morphLightboxMedia(createSource(), createMorph(scheduler), createLightboxMediaMorphHandoff(() => target, () => {
      standIn = findStandIn();
    }));
    onTestFinished(() => standIn?.remove());
    expect([standIn!.width, standIn!.height]).toEqual([300, 300]);
    expect(readVisibleBox(standIn!)).toEqual([10, 70, 300, 300]);
  });

  test("draws the stand-in no larger than the source's own pixels", () => {
    const { scheduler } = createFrames();
    const source = createSource();

    source.width = 150;
    source.height = 150;
    morphLightboxMedia(source, createMorph(scheduler), createLightboxMediaMorphHandoff(createTarget));
    const standIn = findStandIn()!;

    onTestFinished(() => standIn.remove());
    expect([standIn.width, standIn.height]).toEqual([150, 150]);
    expect(readVisibleBox(standIn)).toEqual([10, 70, 300, 300]);
  });

  test("flies the stand-in onto the target, then removes it", () => {
    const { scheduler, runFrame } = createFrames();

    morphLightboxMedia(createSource(), createMorph(scheduler), createLightboxMediaMorphHandoff(createTarget));
    const standIn = findStandIn()!;

    runFrame(0);
    expect(readVisibleBox(standIn)).toEqual([10, 70, 300, 300]);
    runFrame(MORPH_DURATION);
    expect(readVisibleBox(standIn)).toEqual([50, 60, 100, 120]);
    runFrame(MORPH_DURATION + 16);
    expect(findStandIn()).toBeNull();
  });

  test("settles once the stand-in lands", async() => {
    const { scheduler, runFrame } = createFrames();
    const landed = vi.fn();

    void morphLightboxMedia(createSource(), createMorph(scheduler), createLightboxMediaMorphHandoff(createTarget)).then(landed);
    runFrame(0);
    runFrame(MORPH_DURATION);
    await flushMicrotasks();
    expect(landed).not.toHaveBeenCalled();
    runFrame(MORPH_DURATION + 16);
    await flushMicrotasks();
    expect(landed).toHaveBeenCalledOnce();
  });

  test("settles without a flight once it stops looking for the target", async() => {
    const { scheduler } = createFrames();
    const landed = vi.fn();

    void morphLightboxMedia(createSource(), createMorph(scheduler), createLightboxMediaMorphHandoff(() => undefined)).then(landed);
    scheduler.runFrame();
    scheduler.runFrame();
    await flushMicrotasks();
    expect(landed).toHaveBeenCalledOnce();
  });

  test("lands on the target after the given duration", () => {
    const { scheduler, runFrame } = createFrames();

    morphLightboxMedia(createSource(), createMorph(scheduler, 100), createLightboxMediaMorphHandoff(createTarget));
    const standIn = findStandIn()!;

    runFrame(0);
    runFrame(100);
    expect(readVisibleBox(standIn)).toEqual([50, 60, 100, 120]);
    runFrame(116);
    expect(findStandIn()).toBeNull();
  });

  test("hides the target during the flight and restores its visibility on landing", () => {
    const { scheduler, runFrame } = createFrames();
    const target = createTarget();

    target.style.setProperty("visibility", "visible", "important");
    morphLightboxMedia(createSource(), createMorph(scheduler), createLightboxMediaMorphHandoff(() => target));
    runFrame(0);
    expect(target.style.visibility).toBe("hidden");
    runFrame(MORPH_DURATION);
    runFrame(MORPH_DURATION + 16);
    expect([target.style.visibility, target.style.getPropertyPriority("visibility")]).toEqual(["visible", "important"]);
  });

  test("flies to an SVG target without changing its visibility", () => {
    const { scheduler, runFrame } = createFrames();
    const target = document.createElementNS("http://www.w3.org/2000/svg", "svg");

    document.body.append(target);

    morphLightboxMedia(createSource(), createMorph(scheduler), createLightboxMediaMorphHandoff(() => target));
    runFrame(0);

    expect(target.getAttribute("visibility")).toBeNull();

    runFrame(MORPH_DURATION);
    runFrame(MORPH_DURATION + 16);

    expect(findStandIn()).toBeNull();
  });

  test("restores the target's visibility when it leaves the page mid-flight", () => {
    const { scheduler, runFrame } = createFrames();
    const target = createTarget();

    morphLightboxMedia(createSource(), createMorph(scheduler), createLightboxMediaMorphHandoff(() => target));
    runFrame(0);
    target.remove();
    runFrame(MORPH_DURATION / 2);
    expect(target.style.visibility).toBe("");
  });

  test("lands on the target where it is now when it moves mid-flight", () => {
    const { scheduler, runFrame } = createFrames();
    const target = createTarget();

    morphLightboxMedia(createSource(), createMorph(scheduler), createLightboxMediaMorphHandoff(() => target));
    const standIn = findStandIn()!;

    onTestFinished(() => standIn.remove());
    runFrame(0);
    moveTo(target, { left: 50, top: -500, width: 100, height: 120 });
    runFrame(MORPH_DURATION);
    expect(readVisibleBox(standIn)).toEqual([50, -500, 100, 120]);
  });

  test("narrows the stand-in from the viewport to the target's nearest clipping ancestor", () => {
    const { scheduler, runFrame } = createFrames();
    const pane = document.createElement("div");
    const wrapper = document.createElement("div");
    const target = createTarget();

    pane.style.overflow = "hidden";
    wrapper.style.overflow = "visible";
    wrapper.append(target);
    pane.append(wrapper);
    document.body.append(pane);
    onTestFinished(() => pane.remove());
    moveTo(pane, { left: 0, top: 100, width: 400, height: 400 });
    morphLightboxMedia(createSource(), createMorph(scheduler), createLightboxMediaMorphHandoff(() => target));
    const standIn = findStandIn()!;

    runFrame(0);
    expect(readVisibleBox(standIn)).toEqual([10, 70, 300, 300]);
    runFrame(MORPH_DURATION);
    expect(readVisibleBox(standIn)).toEqual([50, 100, 100, 80]);
    runFrame(MORPH_DURATION + 16);
  });

  test("drops the stand-in when the target leaves the page mid-flight", () => {
    const { scheduler, runFrame } = createFrames();
    const target = createTarget();

    morphLightboxMedia(createSource(), createMorph(scheduler), createLightboxMediaMorphHandoff(() => target));
    runFrame(0);
    target.remove();
    runFrame(MORPH_DURATION / 2);
    expect(findStandIn()).toBeNull();
  });

  test("keeps the stand-in while it looks for the target, and drops it after its frame limit", () => {
    const { scheduler } = createFrames();
    const standInsByFrame: (HTMLCanvasElement | null)[] = [];

    morphLightboxMedia(createSource(), createMorph(scheduler), createLightboxMediaMorphHandoff(() => undefined));
    standInsByFrame.push(findStandIn());
    scheduler.runFrame();
    standInsByFrame.push(findStandIn());
    scheduler.runFrame();
    standInsByFrame.push(findStandIn());
    expect(standInsByFrame.map(standIn => standIn !== null)).toEqual([true, true, false]);
  });

  test("flies to a target that appears while it looks", () => {
    const { scheduler, runFrame } = createFrames();
    const target = createTarget();
    let isMounted = false;

    morphLightboxMedia(createSource(), createMorph(scheduler), createLightboxMediaMorphHandoff(() => (isMounted ? target : undefined)));
    const standIn = findStandIn()!;

    runFrame(0);
    isMounted = true;
    runFrame(16);
    runFrame(16);
    runFrame(16 + MORPH_DURATION);
    expect(readVisibleBox(standIn)).toEqual([50, 60, 100, 120]);
    runFrame(32 + MORPH_DURATION);
    expect(findStandIn()).toBeNull();
  });

  test("closes once, before it looks for the target", () => {
    const { scheduler } = createFrames();
    const calls: string[] = [];

    morphLightboxMedia(createSource(), createMorph(scheduler), createLightboxMediaMorphHandoff(() => {
      calls.push("locate");
      return undefined;
    }, () => calls.push("close")));
    scheduler.runFrame();
    expect(calls).toEqual(["close", "locate", "locate"]);
  });

  test("closes without a stand-in when the source has nothing drawn yet", () => {
    const { scheduler } = createFrames();
    const close = vi.fn();

    morphLightboxMedia(document.createElement("img"), createMorph(scheduler), createLightboxMediaMorphHandoff(() => undefined, close));
    expect(close).toHaveBeenCalledOnce();
    expect(findStandIn()).toBeNull();
  });

  test("closes without a stand-in when the video has no frame yet", () => {
    const { scheduler } = createFrames();
    const close = vi.fn();
    const video = Object.defineProperties(document.createElement("video"), { videoWidth: { value: 0 }, videoHeight: { value: 0 } });

    morphLightboxMedia(video, createMorph(scheduler), createLightboxMediaMorphHandoff(() => undefined, close));
    expect(close).toHaveBeenCalledOnce();
    expect(findStandIn()).toBeNull();
  });
});
