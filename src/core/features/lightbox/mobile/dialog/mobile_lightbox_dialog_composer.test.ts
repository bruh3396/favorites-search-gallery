import { LightboxStage, createLightboxStage } from "@/core/features/lightbox/stage/lightbox_stage";
import { Mock, describe, expect, test, vi } from "vitest";
import { Readable, Signal, computed } from "@/core/utils/reactive/signal";
import { BackStack } from "@/core/ui/back_stack/back_stack";
import { DEFAULT_LIGHTBOX_SWIPE_CONFIGURATION } from "@/core/features/lightbox/mobile/swipe/lightbox_swipe";
import { KeyedStoredValue } from "@/core/utils/storage/keyed_stored_value";
import { LightboxFavorite } from "@/core/features/lightbox/lightbox_favorite";
import { LightboxMode } from "@/core/features/lightbox/lightbox_mode";
import { LightboxNeighbors } from "@/core/features/lightbox/navigation/lightbox_neighbors";
import { MediaResolver } from "@/core/domain/media/media_resolver";
import { MemoryHistory } from "@/adapters/memory/ports/history/memory_history";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { MemoryRemoteMedia } from "@/adapters/memory/ports/remote_media/memory_remote_media";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { MemorySizeObserver } from "@/adapters/memory/ports/size_observer/memory_size_observer";
import { MemoryViewport } from "@/adapters/memory/ports/viewport/memory_viewport";
import { MobileLightboxDialogClass } from "@/core/features/lightbox/mobile/dialog/mobile_lightbox_dialog";
import { Post } from "@/core/domain/post/post";
import { Size } from "@/core/utils/geometry/size";
import { composeMobileLightboxDialog } from "@/core/features/lightbox/mobile/dialog/mobile_lightbox_dialog_composer";
import { createPost } from "@/testing/post";
import { flushMicrotasks } from "@/testing/microtask_utilities";
import { render } from "@/core/ui/h/h";

const PREVIOUS = createPost({ id: "1", media: { kind: "image", locator: "previous.jpg" } });
const SHOWN = createPost({ id: "2", media: { kind: "image", locator: "shown.jpg" } });
const NEXT = createPost({ id: "3", media: { kind: "image", locator: "next.jpg" } });
const { settleDuration } = DEFAULT_LIGHTBOX_SWIPE_CONFIGURATION;

interface Setup {
  root: HTMLElement;
  track: HTMLElement;
  isOpen: Signal<boolean>;
  currentItem: Signal<Post | undefined>;
  neighbors: Signal<LightboxNeighbors<Post>>;
  scheduler: MemoryScheduler;
  backStack: BackStack;
  closeLayer: () => void;
  goToNext: () => Promise<void>;
  closeNow: () => void;
  close: () => void;
  download: Mock<(post: Post) => void>;
}

function setup({ lightboxFavorite }: { lightboxFavorite?: LightboxFavorite<Post> } = {}): Setup {
  const isOpen = new Signal(true);
  const currentItem = new Signal<Post | undefined>(SHOWN);
  const neighbors = new Signal<LightboxNeighbors<Post>>({ previous: PREVIOUS, next: NEXT });
  const scheduler = new MemoryScheduler();
  const sizeObserver = new MemorySizeObserver();
  const viewport = new MemoryViewport();
  const remoteMedia = new MemoryRemoteMedia();
  const mediaResolver = new MediaResolver(media => remoteMedia.resolveMedia(media));
  const localKeyedValues = new MemoryLocalKeyedValues();
  const lightboxPreferences = {
    mode: new Signal<LightboxMode>("full"),
    volume: new KeyedStoredValue({ key: "volume", defaultValue: 1 }, { storedValueStorage: localKeyedValues }),
    muted: new KeyedStoredValue({ key: "muted", defaultValue: false }, { storedValueStorage: localKeyedValues })
  };
  const backStack = new BackStack({ history: new MemoryHistory() });
  const closeLayer = vi.fn();
  const goToNext = vi.fn(() => Promise.resolve());
  const closeNow = vi.fn();
  const download = vi.fn<(post: Post) => void>();
  const isMorphing = new Signal(false);
  let close: () => void = () => undefined;
  const lightbox = {
    isOpen, currentItem, neighbors, goToNext, closeNow, isMorphing,
    position: new Signal({ index: 1, total: 3 }),
    sequence: new Signal(undefined),
    goToPrevious: vi.fn(() => Promise.resolve()),
    handleClose: (registeredClose: () => void): (() => void) => {
      close = registeredClose;
      return () => undefined;
    },
    createStage: (frameSize: Readable<Size>): LightboxStage => createLightboxStage<Post>({
      scheduler, viewport, remoteMedia, mediaResolver, lightboxNavigation: { currentItem, neighbors }, lightboxPreferences, frameSize,
      isPresent: computed(() => isOpen.value || isMorphing.value),
      retainedItems: new Signal<readonly Post[]>([]),
      prefetchedItems: new Signal<readonly Post[]>([])
    })
  };
  const { result: root } = render(document, () => composeMobileLightboxDialog<Post>({
    scheduler, sizeObserver, viewport, lightbox, lightboxPreferences, backStack, lightboxFavorite,
    lightboxActions: { download, openOriginal: vi.fn(), openPostPage: vi.fn() },
    locateItem: () => undefined
  }));
  const track = root.querySelector<HTMLElement>(`.${MobileLightboxDialogClass.track}`)!;
  const stage = [...track.children].find(page => !page.hasAttribute("data-side"))!;

  track.setPointerCapture = vi.fn();
  sizeObserver.resize(stage, { width: 400, height: 800 });
  backStack.load();
  backStack.push(closeLayer);
  document.body.replaceChildren(root);
  return { root, track, isOpen, currentItem, neighbors, scheduler, backStack, closeLayer, goToNext, closeNow, close: () => close(), download };
}

function findButton(root: HTMLElement, label: string): HTMLButtonElement {
  return [...root.querySelectorAll("button")].find(button => button.getAttribute("aria-label") === label || button.textContent === label)!;
}

function swipe(track: HTMLElement, scheduler: MemoryScheduler, deltaX: number, deltaY: number): void {
  const pointer = (type: string, clientX: number, clientY: number): PointerEvent => (
    new PointerEvent(type, { pointerId: 1, isPrimary: true, clientX, clientY, bubbles: true })
  );

  track.dispatchEvent(pointer("pointerdown", 200, 400));
  scheduler.advance(1_000);
  track.dispatchEvent(pointer("pointermove", 200 + deltaX, 400 + deltaY));
  track.dispatchEvent(pointer("pointerup", 200 + deltaX, 400 + deltaY));
}

function tap(track: HTMLElement, scheduler: MemoryScheduler): void {
  swipe(track, scheduler, 0, 0);
}

function isMenuOpen(root: HTMLElement): boolean {
  return root.querySelector<HTMLElement>("section[aria-label='More']")!.inert === false;
}

describe("composeMobileLightboxDialog", () => {
  test("closes through the back stack", () => {
    const { root, closeLayer } = setup();

    findButton(root, "Close").click();
    expect(closeLayer).toHaveBeenCalledOnce();
  });

  test("closes the lightbox through the closer once asked", () => {
    const { close, closeNow } = setup();

    close();
    expect(closeNow).toHaveBeenCalledOnce();
  });

  test("turns to the next item on a swipe", async() => {
    const { track, scheduler, goToNext } = setup();

    swipe(track, scheduler, -200, 0);
    scheduler.advance(settleDuration);
    await flushMicrotasks();
    expect(goToNext).toHaveBeenCalledOnce();
  });

  test("closes on a swipe down", () => {
    const { track, scheduler, closeLayer } = setup();

    swipe(track, scheduler, 0, 300);
    expect(closeLayer).toHaveBeenCalledOnce();
  });

  test("won't turn toward a side with no neighbor", () => {
    const { track, scheduler, neighbors, goToNext } = setup();

    neighbors.value = { previous: PREVIOUS };
    swipe(track, scheduler, -200, 0);
    scheduler.advance(settleDuration);
    expect(goToNext).not.toHaveBeenCalled();
  });

  test("peeks at the neighbors' previews beside the item shown", () => {
    const { track } = setup();
    const [previousPage, , nextPage] = [...track.children];

    expect([previousPage!.querySelector("img")!.getAttribute("src"), nextPage!.querySelector("img")!.getAttribute("src")])
      .toEqual(["previous.jpg", "next.jpg"]);
  });

  test("hides its controls on a tap and shows them on the next", () => {
    const { root, track, scheduler } = setup();

    tap(track, scheduler);
    const wasBare = root.hasAttribute("data-bare");

    tap(track, scheduler);
    expect([wasBare, root.hasAttribute("data-bare")]).toEqual([true, false]);
  });

  test("shows its controls again when reopened", () => {
    const { root, track, scheduler, isOpen } = setup();

    tap(track, scheduler);
    isOpen.value = false;
    isOpen.value = true;
    expect(root.hasAttribute("data-bare")).toBe(false);
  });

  test("opens its menu as a layer and runs a row's action on the item shown after closing the menu", () => {
    const { root, download } = setup();

    findButton(root, "More").click();
    const wasMenuOpen = isMenuOpen(root);

    findButton(root, "Download").click();
    expect([wasMenuOpen, isMenuOpen(root), download.mock.calls]).toEqual([true, false, [[SHOWN]]]);
  });

  test("starts a slideshow from its menu, hiding its controls until a tap stops it", () => {
    const { root, track, scheduler } = setup();

    findButton(root, "More").click();
    findButton(root, "Start Slideshow").click();
    const wasBare = root.hasAttribute("data-bare");

    tap(track, scheduler);
    expect([wasBare, isMenuOpen(root), root.hasAttribute("data-bare")]).toEqual([true, false, false]);
  });

  test("adds the item shown to favorites and shows when it is one", () => {
    const favoritedIds = new Set<string>();
    const lightboxFavorite: LightboxFavorite<Post> = { isFavorited: post => favoritedIds.has(post.id), add: post => favoritedIds.add(post.id) };
    const { root, currentItem } = setup({ lightboxFavorite });

    findButton(root, "Add Favorite").click();
    currentItem.value = NEXT;
    currentItem.value = SHOWN;
    expect([[...favoritedIds], findButton(root, "Favorited") !== undefined]).toEqual([["2"], true]);
  });

  test("leaves out the heart without a way to favorite", () => {
    const { root } = setup();

    expect(findButton(root, "Add Favorite")).toBeUndefined();
  });
});
