import { Mock, describe, expect, test, vi } from "vitest";
import { BackStack } from "@/core/ui/back_stack/back_stack";
import { FavoritesActions } from "@/core/features/favorites/actions/favorites_actions";
import { ListSequence } from "@/core/features/lightbox/navigation/list_sequence";
import { MOBILE_POST_LIST_APP_STORAGE_SCHEMA } from "@/core/app/post_list/mobile/mobile_post_list_app_storage_schema";
import { MediaResolver } from "@/core/domain/media/media_resolver";
import { MemoryHistory } from "@/adapters/memory/ports/history/memory_history";
import { MemoryLocalFavorites } from "@/adapters/memory/ports/local_favorites/memory_local_favorites";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { MemoryRemoteMedia } from "@/adapters/memory/ports/remote_media/memory_remote_media";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { MemorySizeObserver } from "@/adapters/memory/ports/size_observer/memory_size_observer";
import { MemoryViewport } from "@/adapters/memory/ports/viewport/memory_viewport";
import { Milestone } from "@/core/utils/reactive/milestone";
import { Post } from "@/core/domain/post/post";
import { Signal } from "@/core/utils/reactive/signal";
import { composeMobilePostListLightbox } from "@/core/app/post_list/mobile/lightbox/mobile_post_list_lightbox_composer";
import { createPost } from "@/testing/post";
import { createStoredTree } from "@/core/utils/storage/stored_tree";
import { flushMicrotasks } from "@/testing/microtask_utilities";
import { render } from "@/core/ui/h/h";

interface Setup {
  mobilePostListLightbox: ReturnType<typeof composeMobilePostListLightbox>;
  posts: readonly Post[];
  favoritesActions: FavoritesActions;
  history: MemoryHistory;
  view: HTMLElement;
  open: Mock<(url: string) => void>;
  copyText: Mock<(text: string, message: string) => void>;
}

function setup(): Setup {
  const posts = ["1", "2"].map(id => createPost({ id, tags: "solo smile", media: { kind: "image", locator: `images/${id}` } }));
  const loaded = new Milestone();
  const open = vi.fn<(url: string) => void>();
  const copyText = vi.fn<(text: string, message: string) => void>();
  const history = new MemoryHistory();
  const backStack = new BackStack({ history });
  const favoritesActions = new FavoritesActions({ favoritedByDefault: false, userLoggedIn: true }, {
    remoteFavorites: { add: (): Promise<"added"> => Promise.resolve("added"), remove: (): Promise<boolean> => Promise.resolve(true) },
    localFavorites: new MemoryLocalFavorites(),
    acceptsChanges: (): boolean => true
  });
  const { mobilePostList: mobilePostListPreferences } = createStoredTree(
    MOBILE_POST_LIST_APP_STORAGE_SCHEMA.preferences,
    new MemoryLocalKeyedValues(),
    ["mobilePostList"]
  );
  const mobilePostListLightbox = composeMobilePostListLightbox({
    scheduler: new MemoryScheduler(), sizeObserver: new MemorySizeObserver(), viewport: new MemoryViewport(), remoteMedia: new MemoryRemoteMedia(),
    mediaResolver: new MediaResolver(media => Promise.resolve(media)),
    lightboxActions: { openPostPage: vi.fn(), openOriginal: vi.fn(), download: vi.fn() },
    locateItem: () => undefined,
    mobilePostListPreferences, favoritesActions, backStack,
    mediaSequence: new ListSequence(new Signal(posts)),
    tagCategoryLibrary: { loaded, get: () => undefined, fetchMissing: () => Promise.resolve() },
    navigator: { open },
    remotePages: { searchUrl: query => `search/${query}`, wikiUrl: tag => `wiki/${tag}` },
    copyText,
    announce: vi.fn()
  });
  const { result: view } = render(document, () => mobilePostListLightbox.createView());

  backStack.load();
  document.body.replaceChildren(view);
  loaded.reach();
  return { mobilePostListLightbox, posts, favoritesActions, history, view, open, copyText };
}

describe("composeMobilePostListLightbox", () => {
  test("opens on the tapped post as a layer Back closes", () => {
    const { mobilePostListLightbox, posts, history } = setup();
    const { lightbox } = mobilePostListLightbox;
    const opened = [mobilePostListLightbox.open(posts[1]!), lightbox.currentItem.peek()?.id, [...history.depths]];

    history.back(1);
    expect([opened, lightbox.isOpen.peek()]).toEqual([[true, "2", [0, 1]], false]);
  });

  test("stays closed on a post without media, leaving history alone", () => {
    const { mobilePostListLightbox, history } = setup();

    expect([mobilePostListLightbox.open(createPost({ id: "3" })), history.depths]).toEqual([false, [0]]);
  });

  test("adds the shown post to favorites from its heart", async() => {
    const { mobilePostListLightbox, posts, favoritesActions, view } = setup();

    mobilePostListLightbox.open(posts[0]!);
    view.querySelector<HTMLButtonElement>("button[aria-label='Add Favorite']")!.click();
    await flushMicrotasks();
    expect(favoritesActions.isFavorited("1")).toBe(true);
  });

  test("shows the shown post's tags in its details", async() => {
    const { mobilePostListLightbox, posts, view } = setup();

    mobilePostListLightbox.open(posts[0]!);
    view.querySelector<HTMLButtonElement>("button[aria-label='Details']")!.click();
    await flushMicrotasks();
    expect(["smile", "solo"].map(tag => [...view.querySelectorAll("button")].some(button => button.textContent === tag))).toEqual([true, true]);
  });

  test.each<[string, "copyText" | "open", unknown[]]>([
    ["Copy", "copyText", ["solo", "Copied solo"]],
    ["Search Rule34", "open", ["search/solo"]],
    ["Rule34 Wiki", "open", ["wiki/solo"]]
  ])("hands a tapped tag to its %s item", async(itemText, handlerName, call) => {
    const lightboxSetup = setup();

    lightboxSetup.mobilePostListLightbox.open(lightboxSetup.posts[0]!);
    await flushMicrotasks();
    [...lightboxSetup.view.querySelectorAll<HTMLElement>("button")].find(button => button.textContent === "solo")!.click();
    [...lightboxSetup.view.querySelectorAll<HTMLElement>("[role^=menuitem]")].find(item => item.textContent?.startsWith(itemText) === true)!.click();
    expect(lightboxSetup[handlerName].mock.calls).toEqual([call]);
  });
});
