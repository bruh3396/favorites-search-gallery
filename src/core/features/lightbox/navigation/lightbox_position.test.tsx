import { LightboxPosition, LightboxPositionClass } from "@/core/features/lightbox/navigation/lightbox_position";
import { Readable, Signal } from "@/core/utils/reactive/signal";
import { describe, expect, onTestFinished, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { ListSequence } from "@/core/features/lightbox/navigation/list_sequence";
import { MediaSequencePosition } from "@/core/features/lightbox/navigation/media_sequence_position";
import POSITION_CSS from "@/core/features/lightbox/navigation/lightbox_position.css?inline";
import { Post } from "@/core/domain/post/post";
import { createPost } from "@/testing/post";
import { expectClassesStyled } from "@/testing/css_utilities";

const POSTS = [createPost({ id: "1" }), createPost({ id: "2" })];

function renderPosition(
  position: Readable<MediaSequencePosition | undefined>,
  mediaSequence: Readable<ListSequence<Post> | undefined> = new Signal(undefined)
): HTMLElement {
  const { result: element, dispose } = render(document, () => <LightboxPosition<Post> position={position} mediaSequence={mediaSequence} />);

  onTestFinished(dispose);
  return element as HTMLElement;
}

function renderStill(mediaSequencePosition: MediaSequencePosition | undefined): HTMLElement {
  return renderPosition(new Signal(mediaSequencePosition));
}

function renderSequenced(mediaSequence: Readable<ListSequence<Post> | undefined>): HTMLElement {
  return renderPosition(new Signal({ index: 0, total: 1 }), mediaSequence);
}

function createListSequence(posts: Readable<readonly Post[]> = new Signal(POSTS)): ListSequence<Post> {
  return new ListSequence({ wraps: false }, posts);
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

  test("marks a search change whenever its sequence is replaced, even at the same total, not on first show", () => {
    stubAnimations();
    const mediaSequence = new Signal<ListSequence<Post> | undefined>(undefined);
    const element = renderSequenced(mediaSequence);

    mediaSequence.value = createListSequence();
    const firstShownMark = element.dataset.searchChanged;

    mediaSequence.value = createListSequence();
    expect([firstShownMark, element.dataset.searchChanged]).toEqual([undefined, "true"]);
  });

  test("marks no search change while the list under its sequence changes", () => {
    stubAnimations();
    const posts = new Signal<readonly Post[]>(POSTS);
    const element = renderSequenced(new Signal(createListSequence(posts)));

    posts.value = POSTS.slice(1);
    expect(element.dataset.searchChanged).toBeUndefined();
  });

  test("restarts its animations on every search change", () => {
    const restarts = stubAnimations();
    const mediaSequence = new Signal<ListSequence<Post> | undefined>(createListSequence());

    renderSequenced(mediaSequence);
    mediaSequence.value = createListSequence();
    mediaSequence.value = createListSequence();
    const wasEachRestartedOnce = restarts.every(animation => (
      vi.mocked(animation.cancel).mock.calls.length === 1 && vi.mocked(animation.play).mock.calls.length === 1
    ));

    expect([restarts.length, wasEachRestartedOnce]).toEqual([6, true]);
  });

  test("clears the mark on close, so reopening shows no change", () => {
    stubAnimations();
    const mediaSequence = new Signal<ListSequence<Post> | undefined>(createListSequence());
    const element = renderSequenced(mediaSequence);

    mediaSequence.value = createListSequence();
    mediaSequence.value = undefined;
    mediaSequence.value = createListSequence();
    expect(element.dataset.searchChanged).toBeUndefined();
  });
});
