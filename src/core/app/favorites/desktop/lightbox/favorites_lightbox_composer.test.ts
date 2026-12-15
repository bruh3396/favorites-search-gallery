import { Mock, afterEach, describe, expect, onTestFinished, test, vi } from "vitest";
import { DEFAULT_LIGHTBOX_KEY_BINDINGS } from "@/core/features/lightbox/desktop/commands/default_lightbox_key_bindings";
import { FAVORITES_APP_STORAGE_SCHEMA } from "@/core/app/favorites/desktop/favorites_app_storage_schema";
import { FavoriteAddResult } from "@/core/features/favorites/actions/favorite_add_result";
import { FavoritesCollection } from "@/core/features/favorites/collection/favorites_collection";
import { FavoritesSearchIndex } from "@/core/features/favorites/search/favorites_search_index";
import { FavoritesWorkspace } from "@/core/app/favorites/workspace/favorites_workspace";
import { LightboxPositionClass } from "@/core/features/lightbox/desktop/navigation/lightbox_position";
import { MediaItem } from "@/core/domain/media/media_item";
import { MediaResolver } from "@/core/domain/media/media_resolver";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { MemoryRandomSource } from "@/adapters/memory/ports/random_source/memory_random_source";
import { MemoryRemoteMedia } from "@/adapters/memory/ports/remote_media/memory_remote_media";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { MemorySizeObserver } from "@/adapters/memory/ports/size_observer/memory_size_observer";
import { MemoryViewport } from "@/adapters/memory/ports/viewport/memory_viewport";
import { Signal } from "@/core/utils/reactive/signal";
import { StringInterner } from "@/core/utils/string/string_interner";
import { TagCategory } from "@/core/domain/tag/tag_category";
import { buildFavoritesWorkspace } from "@/core/app/favorites/testing/favorites_workspace_builder";
import { composeFavoritesLightbox } from "@/core/app/favorites/desktop/lightbox/favorites_lightbox_composer";
import { createPost } from "@/testing/post";
import { createStoredTree } from "@/core/utils/storage/stored_tree";
import { createVirtualGridControls } from "@/core/ui/virtual_grid/testing/virtual_grid_controls";
import { flushMicrotasks } from "@/testing/microtask_utilities";
import { render } from "@/core/ui/h/h";

const LONGER_THAN_ANY_DELAY = 60_000;

interface Setup {
  favoritesLightbox: ReturnType<typeof composeFavoritesLightbox>;
  favoritesWorkspace: FavoritesWorkspace;
  scheduler: MemoryScheduler;
  view: HTMLElement;
  add: Mock<(favoriteId: string) => Promise<FavoriteAddResult>>;
  open: Mock<(url: string) => void>;
  copyText: Mock<(text: string, message: string) => void>;
  copyId: Mock<(mediaItem: MediaItem) => void>;
  announce: Mock<(message: string) => void>;
  openAt: (index: number) => void;
}

function setup(tagsByFavorite: readonly string[]): Setup {
  const posts = tagsByFavorite.map((tags, index) => createPost({ id: String(index + 1), tags, media: { kind: "image", locator: `images/${index + 1}` } }));
  const favoritesSearchIndex = new FavoritesSearchIndex(new StringInterner());
  const favoritesPreferences = createStoredTree(FAVORITES_APP_STORAGE_SCHEMA.preferences, new MemoryLocalKeyedValues(), ["favorites"]).favorites;
  const scheduler = new MemoryScheduler();
  const add = vi.fn<(favoriteId: string) => Promise<FavoriteAddResult>>(() => Promise.resolve("added"));
  const open = vi.fn<(url: string) => void>();
  const copyText = vi.fn<(text: string, message: string) => void>();
  const copyId = vi.fn<(mediaItem: MediaItem) => void>();
  const announce = vi.fn<(message: string) => void>();

  favoritesSearchIndex.rebuild(new FavoritesCollection(new StringInterner()).append(posts));
  favoritesPreferences.lightbox.details.isOpen.set(true);
  const favoritesWorkspace = buildFavoritesWorkspace({ favoritesSearchIndex, randomSource: new MemoryRandomSource([0.25, 0.5]) });
  const favoritesLightbox = composeFavoritesLightbox({
    scheduler, sizeObserver: new MemorySizeObserver(), viewport: new MemoryViewport(), remoteMedia: new MemoryRemoteMedia(),
    mediaResolver: new MediaResolver(media => Promise.resolve(media)),
    lightboxActions: { openPostPage: vi.fn(), openOriginal: vi.fn(), download: vi.fn(), copyId },
    lightboxKeyBindings: new Signal({ ...DEFAULT_LIGHTBOX_KEY_BINDINGS, addFavorite: ["e"] }),
    favoritesPreferences, favoritesWorkspace,
    favoritesService: {
      isFavorited: () => false,
      countFavoritesWithTag: tag => tagsByFavorite.filter(tags => tags.split(" ").includes(tag)).length,
      actions: { add, remove: (): Promise<boolean> => Promise.resolve(true) }
    },
    tagCategoryLibrary: { get: (): TagCategory => "character", getMany: () => Promise.resolve(new Map()) },
    navigator: { open },
    remotePages: { searchUrl: query => `search/${query}`, wikiUrl: tag => `wiki/${tag}` },
    copyText, announce
  });
  const { result: view } = render(document, () => favoritesLightbox.createView());
  const favorites = favoritesWorkspace.activeFavoritesSearch.peek().matchedFavorites.peek();

  document.body.append(view);
  return {
    favoritesLightbox, favoritesWorkspace, scheduler, view, add, open, copyText, copyId, announce,
    openAt: (index): void => {
      favoritesLightbox.open(favoritesWorkspace.activeFavoritesSearch.peek(), favorites[index]!);
    }
  };
}

function clickByText(view: HTMLElement, selector: string, text: string): void {
  [...view.querySelectorAll<HTMLElement>(selector)].find(element => element.textContent === text)!.click();
}

async function chooseTagItem(view: HTMLElement, tag: string, itemText: string): Promise<void> {
  await flushMicrotasks();
  clickByText(view, "button", tag);
  clickByText(view, "[role^=menuitem]", itemText);
}

function readActiveQuery(favoritesWorkspace: FavoritesWorkspace): string {
  return favoritesWorkspace.activeFavoritesSearch.peek().query.peek();
}

function readPositionElement(view: HTMLElement): HTMLElement {
  return view.querySelector<HTMLElement>(`.${LightboxPositionClass.root}`)!;
}

function chooseMoreMenuItem(view: HTMLElement, itemText: string): void {
  view.querySelector<HTMLElement>("[aria-label=More]")!.click();
  clickByText(view, "[role^=menuitem]", itemText);
}

function readShownId(view: HTMLElement, copyId: Setup["copyId"]): string | undefined {
  chooseMoreMenuItem(view, "Copy IDC");
  return copyId.mock.lastCall?.[0].id;
}

afterEach(() => {
  document.body.replaceChildren();
});

describe("composeFavoritesLightbox", () => {
  describe("open", () => {
    test("steps through the given search's favorites", async() => {
      const { view, copyId, openAt } = setup(["solo", "duo"]);

      openAt(0);
      view.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight" }));
      await flushMicrotasks();
      expect(readShownId(view, copyId)).toBe("2");
    });
  });

  describe("prefetch", () => {
    test("decodes a favorite and its neighbours in the given search", async() => {
      const decodeImage = vi.spyOn(MemoryRemoteMedia.prototype, "decodeImage");
      const { favoritesLightbox, favoritesWorkspace } = setup(["solo", "duo"]);
      const favoritesSearch = favoritesWorkspace.activeFavoritesSearch.peek();

      onTestFinished(() => decodeImage.mockRestore());
      favoritesLightbox.prefetch(favoritesSearch, favoritesSearch.matchedFavorites.peek()[0]!);
      await flushMicrotasks();
      expect(decodeImage).toHaveBeenNthCalledWith(1, { kind: "image", locator: "images/1" }, expect.any(AbortSignal), expect.anything());
      expect(decodeImage).toHaveBeenNthCalledWith(2, { kind: "image", locator: "images/2" }, expect.any(AbortSignal), expect.anything());
    });
  });

  test("steps from the last favorite back to the first", async() => {
    const { view, copyId, openAt } = setup(["solo", "duo", "trio"]);

    openAt(2);
    view.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight" }));
    await flushMicrotasks();
    expect(readShownId(view, copyId)).toBe("1");
  });

  test("adds the favorite it shows through the favorites service, announcing the result", async() => {
    const { view, add, announce, openAt } = setup(["solo"]);

    openAt(0);
    view.dispatchEvent(new KeyboardEvent("keydown", { key: "e" }));
    expect(add).toHaveBeenCalledWith("1");
    await flushMicrotasks();
    expect(announce).toHaveBeenCalledWith("Favorite added");
  });

  test("searches a tag of the favorite it shows, staying on it", async() => {
    const { favoritesLightbox, favoritesWorkspace, view, copyId, openAt } = setup(["solo", "duo"]);

    openAt(0);
    await chooseTagItem(view, "solo", "Search1");
    expect([readActiveQuery(favoritesWorkspace), favoritesLightbox.lightbox.isOpen.peek(), readShownId(view, copyId)]).toEqual(["solo", true, "1"]);
  });

  test("closes into a search of a tag in the grid", async() => {
    const { favoritesLightbox, favoritesWorkspace, view, openAt } = setup(["solo", "duo"]);

    openAt(0);
    await chooseTagItem(view, "solo", "Search in Grid1");
    expect([readActiveQuery(favoritesWorkspace), favoritesLightbox.lightbox.isOpen.peek()]).toEqual(["solo", false]);
  });

  test.each<{ landingName: string; tags: readonly string[]; index: number; landingId: string }>([
    { landingName: "the next favorite still matched, skipping the ones dropped with it", tags: ["smile", "solo", "solo", "smile"], index: 1, landingId: "4" },
    { landingName: "the nearest earlier favorite when none after it is still matched", tags: ["smile", "smile", "solo"], index: 2, landingId: "2" }
  ])("lands on $landingName after filtering out a tag of the favorite it shows", async({ tags, index, landingId }) => {
    const { favoritesWorkspace, view, copyId, openAt } = setup(tags);

    openAt(index);
    await chooseTagItem(view, "solo", "Exclude2");
    await flushMicrotasks();
    expect([readActiveQuery(favoritesWorkspace), readShownId(view, copyId)]).toEqual(["-solo", landingId]);
  });

  test.each<{ itemName: string; tags: readonly string[]; itemText: string }>([
    { itemName: "a search keeping the total", tags: ["solo", "solo"], itemText: "Search2" },
    { itemName: "an inclusion", tags: ["solo", "duo"], itemText: "Include1" },
    { itemName: "an exclusion dropping the favorite it shows", tags: ["solo", "smile", "smile"], itemText: "Exclude2" }
  ])("shows the search change on the position after $itemName", async({ tags, itemText }) => {
    const { view, openAt } = setup(tags);

    openAt(0);
    await chooseTagItem(view, "solo", itemText);
    expect(readPositionElement(view).dataset.searchChanged).toBe("true");
  });

  test("shows the search change on the position again after removing a filter, undoing and clearing", async() => {
    const { view, openAt } = setup(["solo smile", "solo", "duo"]);
    const getAnimations = vi.spyOn(HTMLElement.prototype, "getAnimations");
    const countRestarts = (): number => getAnimations.mock.contexts.filter(element => element === readPositionElement(view)).length;

    onTestFinished(() => {
      getAnimations.mockRestore();
    });
    openAt(0);
    await chooseTagItem(view, "solo", "Include2");
    await chooseTagItem(view, "smile", "Include1");
    const filteredRestartCount = countRestarts();

    view.querySelector<HTMLElement>("[aria-label='Remove smile']")!.click();
    const removedRestartCount = countRestarts();

    clickByText(view, "button", "Undo (3)");
    const undoneRestartCount = countRestarts();

    clickByText(view, "button", "Clear");
    expect([filteredRestartCount, removedRestartCount, undoneRestartCount, countRestarts()]).toEqual([2, 3, 4, 5]);
  });

  test("shows no search change on the position after stepping", async() => {
    const { view, openAt } = setup(["solo", "duo"]);

    openAt(0);
    view.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight" }));
    await flushMicrotasks();
    expect(readPositionElement(view).dataset.searchChanged).toBeUndefined();
  });

  test("glows the position in the searched tag's category color until the search is undone", async() => {
    const { view, openAt } = setup(["solo", "solo smile", "smile"]);

    openAt(0);
    await chooseTagItem(view, "solo", "Include2");
    const filteredTagCategory = view.dataset.tagCategory;

    clickByText(view, "button", "Undo");
    expect([filteredTagCategory, view.dataset.tagCategory, view.style.getPropertyValue("--fsg-LightboxPosition-glow-color")])
      .toEqual(["character", undefined, "var(--fsg-color-tag)"]);
  });

  test("removes a filter, staying on the favorite it shows", async() => {
    const { favoritesWorkspace, view, copyId, openAt } = setup(["solo smile", "solo", "duo"]);

    openAt(0);
    await chooseTagItem(view, "solo", "Include2");
    await chooseTagItem(view, "smile", "Include1");
    view.querySelector<HTMLElement>("[aria-label='Remove smile']")!.click();
    expect([readActiveQuery(favoritesWorkspace), readShownId(view, copyId)]).toEqual(["solo", "1"]);
  });

  test("undoes the last change, returning to the favorite shown before it", async() => {
    const { favoritesWorkspace, view, copyId, openAt } = setup(["solo", "solo smile", "smile"]);

    openAt(0);
    await chooseTagItem(view, "solo", "Include2");
    await chooseTagItem(view, "solo", "Flip to Exclude1");
    const flippedShownId = readShownId(view, copyId);

    clickByText(view, "button", "Undo (2)");
    expect([flippedShownId, readActiveQuery(favoritesWorkspace), readShownId(view, copyId)]).toEqual(["3", "solo", "1"]);
  });

  test("undoes every change, returning to the origin and the favorite shown before the first", async() => {
    const { favoritesWorkspace, view, copyId, openAt } = setup(["solo smile", "solo", "duo"]);

    openAt(0);
    await chooseTagItem(view, "solo", "Include2");
    await chooseTagItem(view, "smile", "Exclude1");
    const excludedShownId = readShownId(view, copyId);

    clickByText(view, "button", "Undo All");
    expect([excludedShownId, readActiveQuery(favoritesWorkspace), readShownId(view, copyId)]).toEqual(["2", "", "1"]);
  });

  test.each<{ buttonLabel: string }>([
    { buttonLabel: "Remove smile" },
    { buttonLabel: "Clear" },
    { buttonLabel: "Undo (2)" },
    { buttonLabel: "Undo All" }
  ])("steps with keys again after pressing $buttonLabel", async({ buttonLabel }) => {
    const { view, copyId, openAt } = setup(["solo smile", "solo", "duo"]);

    openAt(0);
    await chooseTagItem(view, "solo", "Include2");
    await chooseTagItem(view, "smile", "Include1");
    const button = [...view.querySelectorAll<HTMLElement>("button")]
      .find(element => (element.getAttribute("aria-label") ?? element.textContent) === buttonLabel)!;

    button.focus();
    button.click();
    document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    await flushMicrotasks();
    expect(readShownId(view, copyId)).toBe("2");
  });

  test("clears the filters, staying on the favorite it shows", async() => {
    const { favoritesWorkspace, view, copyId, openAt } = setup(["solo smile", "solo", "duo"]);

    openAt(0);
    await chooseTagItem(view, "solo", "Include2");
    await chooseTagItem(view, "smile", "Include1");
    clickByText(view, "button", "Clear");
    expect([readActiveQuery(favoritesWorkspace), readShownId(view, copyId)]).toEqual(["", "1"]);
  });

  test("flips a filter to its exclusion, landing on the first favorite when none it saw is still matched", async() => {
    const { favoritesWorkspace, view, copyId, openAt } = setup(["solo smile", "solo", "smile"]);

    openAt(0);
    await chooseTagItem(view, "smile", "Include2");
    await chooseTagItem(view, "smile", "Flip to Exclude1");
    expect([readActiveQuery(favoritesWorkspace), readShownId(view, copyId)]).toEqual(["-smile", "2"]);
  });

  test("finds the favorite in all favorites from the more menu, closing", async() => {
    const { favoritesLightbox, favoritesWorkspace, view, openAt } = setup(["solo", "duo"]);

    favoritesWorkspace.searchInNewTab("solo");
    openAt(0);
    await flushMicrotasks();
    chooseMoreMenuItem(view, "Find in All");
    expect([readActiveQuery(favoritesWorkspace), favoritesLightbox.lightbox.isOpen.peek()]).toEqual(["", false]);
  });

  test("copies a tag with a message naming it", async() => {
    const { view, copyText, openAt } = setup(["solo"]);

    openAt(0);
    await chooseTagItem(view, "solo", "Copy");
    expect(copyText.mock.calls).toEqual([["solo", "Copied solo"]]);
  });

  test("opens the Rule34 search and wiki pages of a tag", async() => {
    const { view, open, openAt } = setup(["solo"]);

    openAt(0);
    await chooseTagItem(view, "solo", "Search Rule34Middle");
    await chooseTagItem(view, "solo", "Rule34 Wiki");
    expect(open.mock.calls).toEqual([["search/solo"], ["wiki/solo"]]);
  });

  test("searches Rule34 for a tag on a middle click", async() => {
    const { view, open, openAt } = setup(["solo"]);

    openAt(0);
    await flushMicrotasks();
    [...view.querySelectorAll("button")].find(button => button.textContent === "solo")!
      .dispatchEvent(new MouseEvent("auxclick", { bubbles: true, cancelable: true, button: 1 }));
    expect(open.mock.calls).toEqual([["search/solo"]]);
  });

  test("starts a fresh search each time it opens, so the next filter opens a new tab", async() => {
    const { favoritesLightbox, favoritesWorkspace, scheduler, view, openAt } = setup(["smile solo", "smile", "solo"]);

    openAt(0);
    await chooseTagItem(view, "smile", "Include2");
    favoritesLightbox.lightbox.close();
    scheduler.advance(LONGER_THAN_ANY_DELAY);
    openAt(0);
    await chooseTagItem(view, "solo", "Exclude1");
    expect(favoritesWorkspace.tabManager.tabs.peek().map(tab => tab.value.search.query.peek())).toEqual(["", "smile", "smile -solo"]);
  });

  test("reveals the favorite it closes on", () => {
    const { favoritesWorkspace, view, openAt } = setup(["solo", "solo", "solo"]);
    const scrollToIndex = vi.fn();

    const { virtualGridHandle } = favoritesWorkspace.tabManager.tabs.peek().find(tab => tab.id === favoritesWorkspace.activeTabId.peek())!.value;

    virtualGridHandle.attach(createVirtualGridControls({ scrollToIndex }));
    openAt(2);
    view.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
    expect(scrollToIndex).toHaveBeenCalledOnce();
  });
});
