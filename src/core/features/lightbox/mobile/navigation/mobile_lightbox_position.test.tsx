import { MobileLightboxPosition, MobileLightboxPositionClass } from "@/core/features/lightbox/mobile/navigation/mobile_lightbox_position";
import { Readable, Signal } from "@/core/utils/reactive/signal";
import { describe, expect, onTestFinished, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { ListSequence } from "@/core/features/lightbox/navigation/list_sequence";
import { MediaSequencePosition } from "@/core/features/lightbox/navigation/media_sequence_position";
import POSITION_CSS from "@/core/features/lightbox/mobile/navigation/mobile_lightbox_position.css?inline";
import { Post } from "@/core/domain/post/post";
import { createPost } from "@/testing/post";
import { expectClassesStyled } from "@/testing/css_utilities";

const POSTS = [createPost({ id: "1" }), createPost({ id: "2" })];

function renderPosition(
  position: Readable<MediaSequencePosition | undefined>,
  mediaSequence: Readable<ListSequence<Post> | undefined> = new Signal(undefined)
): HTMLElement {
  const { result: element, dispose } = render(document, () => <MobileLightboxPosition<Post> position={position} mediaSequence={mediaSequence} />);

  onTestFinished(dispose);
  return element as HTMLElement;
}

function renderSequenced(mediaSequence: Readable<ListSequence<Post> | undefined>): HTMLElement {
  return renderPosition(new Signal({ index: 0, total: 1 }), mediaSequence).querySelector<HTMLElement>(`.${MobileLightboxPositionClass.root}`)!;
}

function createListSequence(posts: Readable<readonly Post[]> = new Signal(POSTS)): ListSequence<Post> {
  return new ListSequence(posts);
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

describe("MobileLightboxPosition", () => {
  test("styles every class it sets", () => {
    expectClassesStyled(MobileLightboxPositionClass, POSITION_CSS);
  });

  test("shows the item's place among all the results", () => {
    const position = new Signal<MediaSequencePosition | undefined>({ index: 1_233, total: 5_000 });
    const root = renderPosition(position);

    expect(root.textContent).toBe("1,234/ 5,000");
    position.value = { index: 0, total: undefined };
    expect(root.textContent).toBe("1");
  });

  test("hides while there is no position", () => {
    const root = renderPosition(new Signal<MediaSequencePosition | undefined>(undefined));

    expect(root.querySelector<HTMLElement>(`.${MobileLightboxPositionClass.root}`)!.hidden).toBe(true);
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
