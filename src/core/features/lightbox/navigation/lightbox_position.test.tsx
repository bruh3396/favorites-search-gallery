import { LightboxPosition, LightboxPositionClass } from "@/core/features/lightbox/navigation/lightbox_position";
import { describe, expect, onTestFinished, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { MediaSequencePosition } from "@/core/features/lightbox/navigation/media_sequence_position";
import POSITION_CSS from "@/core/features/lightbox/navigation/lightbox_position.css?inline";
import { Signal } from "@/core/utils/reactive/signal";
import { expectClassesStyled } from "@/testing/css_utilities";

function renderPosition(position: Signal<MediaSequencePosition | undefined>): HTMLElement {
  const { result: element, dispose } = render(document, () => <LightboxPosition position={position} />);

  onTestFinished(dispose);
  return element as HTMLElement;
}

function renderStill(mediaSequencePosition: MediaSequencePosition | undefined): HTMLElement {
  return renderPosition(new Signal(mediaSequencePosition));
}

function stubAnimations(): Pick<Animation, "cancel" | "play">[] {
  const restarts: Pick<Animation, "cancel" | "play">[] = [];

  vi.spyOn(HTMLElement.prototype, "getAnimations").mockImplementation(() => {
    const animation = { cancel: vi.fn(), play: vi.fn() };

    restarts.push(animation);
    return [animation as unknown as Animation];
  });
  onTestFinished(() => {
    vi.restoreAllMocks();
  });
  return restarts;
}

describe("LightboxPosition", () => {
  test("styles every class it sets", () => {
    expectClassesStyled(LightboxPositionClass, POSITION_CSS);
  });

  test("shows the one-based position out of the total", () => {
    expect(renderStill({ index: 2, total: 10 }).textContent).toBe("3 / 10");
  });

  test("shows only the position while the total is unknown", () => {
    expect(renderStill({ index: 2, total: undefined }).textContent).toBe("3");
  });

  test("formats large numbers for the locale", () => {
    expect(renderStill({ index: 999, total: 12_345 }).textContent).toBe(`${(1_000).toLocaleString()} / ${(12_345).toLocaleString()}`);
  });

  test("shows nothing without a position", () => {
    expect(renderStill(undefined).textContent).toBe("");
  });

  test("marks a search change when the total changes, not on first show or a step", () => {
    stubAnimations();
    const position = new Signal<MediaSequencePosition | undefined>({ index: 2, total: 10 });
    const element = renderPosition(position);
    const marks: (string | undefined)[] = [element.dataset.searchChanged];

    position.value = { index: 3, total: 10 };
    marks.push(element.dataset.searchChanged);
    position.value = { index: 0, total: 4 };
    marks.push(element.dataset.searchChanged);
    expect(marks).toEqual([undefined, undefined, "true"]);
  });

  test("restarts its animations on every search change", () => {
    const restarts = stubAnimations();
    const position = new Signal<MediaSequencePosition | undefined>({ index: 0, total: 10 });

    renderPosition(position);
    position.value = { index: 0, total: 4 };
    position.value = { index: 0, total: 7 };
    const wasEachRestartedOnce = restarts.every(animation => (
      vi.mocked(animation.cancel).mock.calls.length === 1 && vi.mocked(animation.play).mock.calls.length === 1
    ));

    expect([restarts.length, wasEachRestartedOnce]).toEqual([6, true]);
  });

  test("clears the mark when the position goes, so reopening shows no change", () => {
    stubAnimations();
    const position = new Signal<MediaSequencePosition | undefined>({ index: 0, total: 10 });
    const element = renderPosition(position);

    position.value = { index: 0, total: 4 };
    position.value = undefined;
    position.value = { index: 0, total: 9 };
    expect(element.dataset.searchChanged).toBeUndefined();
  });
});
