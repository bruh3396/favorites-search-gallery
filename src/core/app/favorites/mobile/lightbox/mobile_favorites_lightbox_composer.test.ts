import { Mock, describe, expect, test, vi } from "vitest";
import { BackStack } from "@/core/ui/back_stack/back_stack";
import { FavoriteAddResult } from "@/core/features/favorites/actions/favorite_add_result";
import { FavoritesCollection } from "@/core/features/favorites/collection/favorites_collection";
import { FavoritesSearchIndex } from "@/core/features/favorites/search/favorites_search_index";
import { FavoritesWorkspace } from "@/core/app/favorites/workspace/favorites_workspace";
import { MOBILE_FAVORITES_APP_STORAGE_SCHEMA } from "@/core/app/favorites/mobile/mobile_favorites_app_storage_schema";
import { MediaResolver } from "@/core/domain/media/media_resolver";
import { MemoryHistory } from "@/adapters/memory/ports/history/memory_history";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { MemoryRandomSource } from "@/adapters/memory/ports/random_source/memory_random_source";
import { MemoryRemoteMedia } from "@/adapters/memory/ports/remote_media/memory_remote_media";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { MemorySizeObserver } from "@/adapters/memory/ports/size_observer/memory_size_observer";
import { MemoryViewport } from "@/adapters/memory/ports/viewport/memory_viewport";
import { MobileFavoritesPreferences } from "@/core/app/favorites/mobile/mobile_favorites_preferences";
import { MobileLightboxDialogClass } from "@/core/features/lightbox/mobile/dialog/mobile_lightbox_dialog";
import { StringInterner } from "@/core/utils/string/string_interner";
import { buildFavoritesWorkspace } from "@/core/app/favorites/testing/favorites_workspace_builder";
import { composeMobileFavoritesLightbox } from "@/core/app/favorites/mobile/lightbox/mobile_favorites_lightbox_composer";
import { createPost } from "@/testing/post";
import { createStoredTree } from "@/core/utils/storage/stored_tree";
import { flushMicrotasks } from "@/testing/microtask_utilities";
import { render } from "@/core/ui/h/h";

interface Setup {
  mobileFavoritesLightbox: ReturnType<typeof composeMobileFavoritesLightbox>;
  favoritesWorkspace: FavoritesWorkspace;
  mobileFavoritesPreferences: MobileFavoritesPreferences;
  history: MemoryHistory;
  view: HTMLElement;
  add: Mock<(favoriteId: string) => Promise<FavoriteAddResult>>;
  announce: Mock<(message: string) => void>;
  open: Mock<(url: string) => void>;
  copyText: Mock<(text: string, message: string) => void>;
  openAt: (index: number) => boolean;
  sizeObserver: MemorySizeObserver;
  scheduler: MemoryScheduler;
}

function createPreferences(): MobileFavoritesPreferences {
  return createStoredTree(MOBILE_FAVORITES_APP_STORAGE_SCHEMA.preferences, new MemoryLocalKeyedValues(), ["mobileFavorites"]).mobileFavorites;
}

function setup(tagsByFavorite: readonly string[] = ["", "", ""]): Setup {
  const posts = tagsByFavorite.map((tags, index) => createPost({ id: String(index + 1), tags, media: { kind: "image", locator: `images/${index + 1}` } }));
  const favoritesSearchIndex = new FavoritesSearchIndex(new StringInterner());
  const mobileFavoritesPreferences = createPreferences();
  const history = new MemoryHistory();
  const backStack = new BackStack({ history });
  const add = vi.fn<(favoriteId: string) => Promise<FavoriteAddResult>>(() => Promise.resolve("added"));
  const announce = vi.fn<(message: string) => void>();
  const open = vi.fn<(url: string) => void>();
  const copyText = vi.fn<(text: string, message: string) => void>();
  const sizeObserver = new MemorySizeObserver();
  const scheduler = new MemoryScheduler();

  favoritesSearchIndex.rebuild(new FavoritesCollection(new StringInterner()).append(posts));
  const favoritesWorkspace = buildFavoritesWorkspace({ favoritesSearchIndex, randomSource: new MemoryRandomSource([0.25, 0.5]) });
  const mobileFavoritesLightbox = composeMobileFavoritesLightbox({
    scheduler, sizeObserver, viewport: new MemoryViewport(), remoteMedia: new MemoryRemoteMedia(),
    mediaResolver: new MediaResolver(media => Promise.resolve(media)),
    lightboxActions: { openPostPage: vi.fn(), openOriginal: vi.fn(), download: vi.fn() },
    mobileFavoritesPreferences, favoritesWorkspace, backStack, announce, copyText,
    favoritesService: {
      isFavorited: () => false,
      countFavoritesWithTag: tag => tagsByFavorite.filter(tags => tags.split(" ").includes(tag)).length,
      actions: { add, remove: (): Promise<boolean> => Promise.resolve(true) }
    },
    tagCategoryLibrary: { get: tag => (tag === "solo" ? "character" : undefined), getMany: () => Promise.resolve(new Map()) },
    navigator: { open },
    remotePages: { searchUrl: query => `search/${query}`, wikiUrl: tag => `wiki/${tag}` }
  });
  const { result: view } = render(document, () => mobileFavoritesLightbox.createView());
  const favoritesSearch = favoritesWorkspace.activeFavoritesSearch.peek();

  backStack.load();
  document.body.replaceChildren(view);
  return {
    mobileFavoritesLightbox, favoritesWorkspace, mobileFavoritesPreferences, history, view, add, announce, open, copyText, sizeObserver, scheduler,
    openAt: (index): boolean => mobileFavoritesLightbox.open(favoritesSearch, favoritesSearch.matchedFavorites.peek()[index]!)
  };
}

function clickByText(view: HTMLElement, selector: string, text: string): void {
  [...view.querySelectorAll<HTMLElement>(selector)].find(element => element.textContent === text)!.click();
}

async function openDetails(view: HTMLElement): Promise<void> {
  view.querySelector<HTMLElement>("button[aria-label='Details']")!.click();
  await flushMicrotasks();
}

function chooseTagItem(view: HTMLElement, tag: string, label: string): void {
  clickByText(view, "button", tag);
  [...document.querySelectorAll<HTMLElement>("[role=menuitem]")].find(item => item.textContent?.startsWith(label) === true)!.click();
}

async function includeTags(view: HTMLElement, tags: readonly string[]): Promise<void> {
  for (const tag of tags) {
    await openDetails(view);
    chooseTagItem(view, tag, "Include");
  }
}

function readFilters(view: HTMLElement): string[] {
  return [...view.querySelectorAll("button[aria-label^='Remove ']")].map(button => button.getAttribute("aria-label")!);
}

describe("composeMobileFavoritesLightbox", () => {
  describe("details", () => {
    test("shows the shown favorite's tags from the top bar, as a layer one Back closes", async() => {
      const { view, history, openAt } = setup(["solo smile", "duo"]);

      openAt(0);
      await openDetails(view);
      const shownTags = ["solo", "smile", "duo"].filter(tag => [...view.querySelectorAll("button")].some(button => button.textContent === tag));

      expect([shownTags, history.depths]).toEqual([["solo", "smile"], [0, 1, 2]]);
    });

    test("filters by a tag, closing the details and landing on the next favorite still matched", async() => {
      const { mobileFavoritesLightbox, view, history, openAt } = setup(["smile solo", "smile", "solo"]);

      openAt(0);
      await openDetails(view);
      chooseTagItem(view, "solo", "Exclude");
      expect([mobileFavoritesLightbox.lightbox.currentItem.value?.id, history.depths, readFilters(view)]).toEqual(["2", [0, 1], ["Remove -solo"]]);
    });

    test("removes a filter from the row under the top bar", async() => {
      const { view, favoritesWorkspace, openAt } = setup(["smile solo", "smile", "solo"]);

      openAt(0);
      await openDetails(view);
      chooseTagItem(view, "solo", "Exclude");
      view.querySelector<HTMLElement>("button[aria-label='Remove -solo']")!.click();
      expect([readFilters(view), favoritesWorkspace.activeFavoritesSearch.peek().matchedFavorites.peek().length]).toEqual([[], 3]);
    });

    test("searches a tag in the grid, closing the details and the lightbox in one step", async() => {
      const { mobileFavoritesLightbox, view, favoritesWorkspace, history, openAt } = setup(["smile solo", "smile", "solo"]);

      openAt(0);
      await openDetails(view);
      chooseTagItem(view, "solo", "Search in Grid");
      expect([mobileFavoritesLightbox.lightbox.isOpen.value, history.depths, favoritesWorkspace.activeFavoritesSearch.peek().query.peek()])
        .toEqual([false, [0], "solo"]);
    });

    test("copies a tag and opens its Rule34 pages", async() => {
      const { view, open, copyText, openAt } = setup(["solo"]);

      openAt(0);
      await openDetails(view);
      chooseTagItem(view, "solo", "Copy");
      chooseTagItem(view, "solo", "Search Rule34");
      chooseTagItem(view, "solo", "Rule34 Wiki");
      expect([copyText.mock.calls, open.mock.calls]).toEqual([[["solo", "Copied solo"]], [["search/solo"], ["wiki/solo"]]]);
    });

    test("searches a tag in the lightbox, closing the details", async() => {
      const { mobileFavoritesLightbox, view, history, openAt } = setup(["smile solo", "smile", "solo"]);

      openAt(0);
      await openDetails(view);
      chooseTagItem(view, "solo", "Search");
      expect([mobileFavoritesLightbox.lightbox.isOpen.value, history.depths]).toEqual([true, [0, 1]]);
    });
  });

  test.each([
    { buttonLabel: "Clear", remainingFilters: [] },
    { buttonLabel: "Undo (2)", remainingFilters: ["Remove smile"] },
    { buttonLabel: "Undo All", remainingFilters: [] }
  ])("drops filters from $buttonLabel under the top bar", async({ buttonLabel, remainingFilters }) => {
    const { view, openAt } = setup(["smile solo", "smile", "solo"]);

    openAt(0);
    await includeTags(view, ["smile", "solo"]);
    clickByText(view, "button", buttonLabel);
    expect(readFilters(view)).toEqual(remainingFilters);
  });

  test("tints the lightbox by the searched tag's category until its filters clear", async() => {
    const { view, openAt } = setup(["smile solo", "smile", "solo"]);

    openAt(0);
    await includeTags(view, ["smile", "solo"]);
    const tintedTagCategory = view.dataset.tagCategory;

    clickByText(view, "button", "Clear");
    expect([tintedTagCategory, view.dataset.tagCategory]).toEqual(["character", undefined]);
  });

  test("morphs back to the favorite's tile in the grid on closing", async() => {
    const { view, favoritesWorkspace, history, openAt, sizeObserver, scheduler } = setup();
    const locate = vi.spyOn(favoritesWorkspace, "locate").mockReturnValue(undefined);
    const stage = [...view.querySelector(`.${MobileLightboxDialogClass.track}`)!.children].find(page => !page.hasAttribute("data-side"))!;

    vi.spyOn(HTMLCanvasElement.prototype, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 100, 100));
    openAt(1);
    sizeObserver.resize(stage, { width: 400, height: 800 });
    scheduler.advance(1_000);
    await flushMicrotasks();
    history.back(1);
    vi.restoreAllMocks();
    expect(locate).toHaveBeenCalledWith(expect.objectContaining({ id: "2" }));
  });

  describe("open", () => {
    test("shows the favorite among its search's results", () => {
      const { mobileFavoritesLightbox, openAt } = setup();

      expect(openAt(1)).toBe(true);
      expect([mobileFavoritesLightbox.lightbox.isOpen.value, mobileFavoritesLightbox.lightbox.currentItem.value?.id]).toEqual([true, "2"]);
    });

    test("opens as a layer the back button closes", () => {
      const { mobileFavoritesLightbox, history, openAt } = setup();

      openAt(0);
      history.back(1);
      expect(mobileFavoritesLightbox.lightbox.isOpen.value).toBe(false);
    });

    test("opens nothing while the lightbox is off", () => {
      const { mobileFavoritesLightbox, mobileFavoritesPreferences, history, openAt } = setup();

      mobileFavoritesPreferences.lightbox.mode.set("off");
      expect([openAt(0), mobileFavoritesLightbox.lightbox.isOpen.value, history.depths]).toEqual([false, false, [0]]);
    });
  });

  test("reveals the favorite last shown once it closes", () => {
    const { favoritesWorkspace, history, openAt } = setup();
    const reveal = vi.spyOn(favoritesWorkspace, "reveal");

    openAt(2);
    history.back(1);
    expect(reveal).toHaveBeenCalledWith(expect.objectContaining({ id: "3" }));
  });

  test("adds the favorite shown and announces it", async() => {
    const { view, add, announce, openAt } = setup();

    openAt(0);
    view.querySelector<HTMLButtonElement>("button[aria-label='Add Favorite']")!.click();
    await flushMicrotasks();
    expect([add.mock.calls, announce.mock.calls.length]).toEqual([[["1"]], 1]);
  });
});
