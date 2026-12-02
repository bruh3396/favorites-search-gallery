import { DEFAULT_FAVORITES_WORKSPACE_SNAPSHOT, FAVORITES_WORKSPACE_SNAPSHOT_CODEC } from "@/core/app/favorites/workspace/favorites_workspace_snapshot";
import { Mock, afterEach, describe, expect, test, vi } from "vitest";
import { APP_STORAGE_SCHEMA } from "@/core/app/storage/app_storage_schema";
import { DEFAULT_LIGHTBOX_KEY_BINDINGS } from "@/core/features/lightbox/commands/default_lightbox_key_bindings";
import { Favorite } from "@/core/features/favorites/favorite";
import { FavoriteAddResult } from "@/core/features/favorites/actions/favorite_add_result";
import { FavoriteLightboxIdClass } from "@/core/app/favorites/lightbox/favorite_lightbox_id";
import { FavoritesBlacklist } from "@/core/features/favorites/search/favorites_blacklist";
import { FavoritesCollection } from "@/core/features/favorites/collection/favorites_collection";
import { FavoritesSearchIndex } from "@/core/features/favorites/search/favorites_search_index";
import { FavoritesSession } from "@/core/features/favorites/session/favorites_session";
import { FavoritesWorkspace } from "@/core/app/favorites/workspace/favorites_workspace";
import { KeyedStoredValue } from "@/core/utils/storage/keyed_stored_value";
import { MediaResolver } from "@/core/features/media/media_resolver";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { MemoryRandomSource } from "@/adapters/memory/ports/random_source/memory_random_source";
import { MemoryRemoteMedia } from "@/adapters/memory/ports/remote_media/memory_remote_media";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { MemorySizeObserver } from "@/adapters/memory/ports/size_observer/memory_size_observer";
import { MemoryViewport } from "@/adapters/memory/ports/viewport/memory_viewport";
import { Signal } from "@/core/utils/reactive/signal";
import { StringInterner } from "@/core/utils/string/string_interner";
import { composeFavoritesLightbox } from "@/core/app/favorites/lightbox/favorites_lightbox_composer";
import { createPost } from "@/testing/post";
import { createStoredTree } from "@/core/utils/storage/stored_tree";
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
  openPostPage: Mock<(favorite: Favorite) => void>;
  openAt: (index: number) => void;
}

function setup(tagsByFavorite: readonly string[]): Setup {
  const posts = tagsByFavorite.map((tags, index) => createPost({ id: String(index + 1), tags, media: { kind: "image", locator: `images/${index + 1}` } }));
  const favoritesSearchIndex = new FavoritesSearchIndex(new StringInterner());
  const favoritesPreferences = createStoredTree(APP_STORAGE_SCHEMA.preferences, new MemoryLocalKeyedValues(), ["favorites"]).favorites;
  const scheduler = new MemoryScheduler();
  const add = vi.fn<(favoriteId: string) => Promise<FavoriteAddResult>>(() => Promise.resolve("added"));
  const open = vi.fn<(url: string) => void>();
  const copyText = vi.fn<(text: string, message: string) => void>();
  const openPostPage = vi.fn<(favorite: Favorite) => void>();

  favoritesSearchIndex.rebuild(new FavoritesCollection(new StringInterner()).append(posts));
  favoritesPreferences.pagination.pageSize.set(2);
  favoritesPreferences.lightbox.details.isOpen.set(true);
  const favoritesWorkspace = new FavoritesWorkspace({
    favoritesWorkspaceSnapshot: new KeyedStoredValue(
      { key: "workspace", defaultValue: DEFAULT_FAVORITES_WORKSPACE_SNAPSHOT },
      { storedValueStorage: new MemoryLocalKeyedValues(), codec: FAVORITES_WORKSPACE_SNAPSHOT_CODEC }
    ),
    createSession: (favoritesSearchOptions): FavoritesSession => new FavoritesSession({ favoritesSearchOptions }, {
      favoritesSearchIndex,
      favoritesBlacklist: new FavoritesBlacklist({ blacklistedTags: [], force: false }),
      favoritesPaginationPreferences: favoritesPreferences.pagination,
      randomSource: new MemoryRandomSource()
    }),
    randomSource: new MemoryRandomSource([0.25, 0.5])
  });
  const favoritesLightbox = composeFavoritesLightbox({
    scheduler, sizeObserver: new MemorySizeObserver(), viewport: new MemoryViewport(), remoteMedia: new MemoryRemoteMedia(),
    mediaResolver: new MediaResolver(media => Promise.resolve(media)),
    lightboxActions: { openPostPage, openOriginal: vi.fn(), download: vi.fn() },
    lightboxKeyBindings: new Signal({ ...DEFAULT_LIGHTBOX_KEY_BINDINGS, addFavorite: ["e"] }),
    favoritesPreferences, favoritesWorkspace,
    favoritesService: {
      isFavorited: () => false,
      countFavoritesWithTag: tag => tagsByFavorite.filter(tags => tags.split(" ").includes(tag)).length,
      actions: { add, remove: (): Promise<boolean> => Promise.resolve(true) }
    },
    tagCategoryResolver: { resolve: () => Promise.resolve(new Map()) },
    navigator: { open },
    remotePages: { searchUrl: query => `search/${query}`, wikiUrl: tag => `wiki/${tag}` },
    copyText
  });
  const { result: view } = render(document, () => favoritesLightbox.createView());
  const favorites = favoritesWorkspace.activeFavoritesSession.peek().matchedFavorites.peek();

  document.body.append(view);
  return {
    favoritesLightbox, favoritesWorkspace, scheduler, view, add, open, copyText, openPostPage,
    openAt: (index): void => {
      favoritesLightbox.open(favoritesWorkspace.activeFavoritesSession.peek(), favorites[index]!);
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
  return favoritesWorkspace.activeFavoritesSession.peek().query.peek();
}

function readShownId(view: HTMLElement): string | null {
  return view.querySelector(`.${FavoriteLightboxIdClass.button}`)?.textContent ?? null;
}

afterEach(() => {
  document.body.replaceChildren();
});

describe("composeFavoritesLightbox", () => {
  describe("open", () => {
    test("steps through the given session's favorites", async() => {
      const { view, openAt } = setup(["solo", "duo"]);

      openAt(0);
      view.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight" }));
      await flushMicrotasks();
      expect(readShownId(view)).toBe("2");
    });
  });

  test("turns the workspace to the page holding the favorite it settles on", () => {
    const { favoritesWorkspace, scheduler, openAt } = setup(["solo", "solo", "solo"]);

    openAt(2);
    scheduler.advance(LONGER_THAN_ANY_DELAY);
    expect(favoritesWorkspace.activeFavoritesSession.peek().pageFavorites.peek().map(favorite => favorite.id)).toEqual(["3"]);
  });

  test("adds the favorite it shows through the favorites service", () => {
    const { view, add, openAt } = setup(["solo"]);

    openAt(0);
    view.dispatchEvent(new KeyboardEvent("keydown", { key: "e" }));
    expect(add).toHaveBeenCalledWith("1");
  });

  test("searches a tag of the favorite it shows, staying on it", async() => {
    const { favoritesLightbox, favoritesWorkspace, view, openAt } = setup(["solo", "duo"]);

    openAt(0);
    await chooseTagItem(view, "solo", "Search1");
    expect([readActiveQuery(favoritesWorkspace), favoritesLightbox.isOpen.peek(), readShownId(view)]).toEqual(["solo", true, "1"]);
  });

  test("closes into a search of a tag in the grid", async() => {
    const { favoritesLightbox, favoritesWorkspace, view, openAt } = setup(["solo", "duo"]);

    openAt(0);
    await chooseTagItem(view, "solo", "Search in Grid1");
    expect([readActiveQuery(favoritesWorkspace), favoritesLightbox.isOpen.peek()]).toEqual(["solo", false]);
  });

  test.each<{ landingName: string; tags: readonly string[]; index: number; landingId: string }>([
    { landingName: "the next favorite still matched, skipping the ones dropped with it", tags: ["smile", "solo", "solo", "smile"], index: 1, landingId: "4" },
    { landingName: "the nearest earlier favorite when none after it is still matched", tags: ["smile", "smile", "solo"], index: 2, landingId: "2" }
  ])("lands on $landingName after filtering out a tag of the favorite it shows", async({ tags, index, landingId }) => {
    const { favoritesWorkspace, view, openAt } = setup(tags);

    openAt(index);
    await chooseTagItem(view, "solo", "Exclude2");
    await flushMicrotasks();
    expect([readActiveQuery(favoritesWorkspace), readShownId(view)]).toEqual(["-solo", landingId]);
  });

  test("removes a filter, staying on the favorite it shows", async() => {
    const { favoritesWorkspace, view, openAt } = setup(["solo smile", "solo", "duo"]);

    openAt(0);
    await chooseTagItem(view, "solo", "Include2");
    await chooseTagItem(view, "smile", "Include1");
    view.querySelector<HTMLElement>("[aria-label='Remove smile']")!.click();
    expect([readActiveQuery(favoritesWorkspace), readShownId(view)]).toEqual(["solo", "1"]);
  });

  test("undoes the last change, returning to the favorite shown before it", async() => {
    const { favoritesWorkspace, view, openAt } = setup(["solo", "solo smile", "smile"]);

    openAt(0);
    await chooseTagItem(view, "solo", "Include2");
    await chooseTagItem(view, "solo", "Flip to Exclude1");
    const flippedShownId = readShownId(view);

    clickByText(view, "button", "Undo (2)");
    expect([flippedShownId, readActiveQuery(favoritesWorkspace), readShownId(view)]).toEqual(["3", "solo", "1"]);
  });

  test("clears the filters, staying on the favorite it shows", async() => {
    const { favoritesWorkspace, view, openAt } = setup(["solo smile", "solo", "duo"]);

    openAt(0);
    await chooseTagItem(view, "solo", "Include2");
    await chooseTagItem(view, "smile", "Include1");
    clickByText(view, "button", "Clear Filters");
    expect([readActiveQuery(favoritesWorkspace), readShownId(view)]).toEqual(["", "1"]);
  });

  test("flips a filter to its exclusion, landing on the first favorite when none it saw is still matched", async() => {
    const { favoritesWorkspace, view, openAt } = setup(["solo smile", "solo", "smile"]);

    openAt(0);
    await chooseTagItem(view, "smile", "Include2");
    await chooseTagItem(view, "smile", "Flip to Exclude1");
    expect([readActiveQuery(favoritesWorkspace), readShownId(view)]).toEqual(["-smile", "2"]);
  });

  test("finds the favorite in all favorites from the ID menu, closing", async() => {
    const { favoritesLightbox, favoritesWorkspace, view, openAt } = setup(["solo", "duo"]);

    favoritesWorkspace.searchInNewTab("solo");
    openAt(0);
    await flushMicrotasks();
    clickByText(view, "button", "1");
    clickByText(view, "[role^=menuitem]", "Find in All");
    expect([readActiveQuery(favoritesWorkspace), favoritesLightbox.isOpen.peek()]).toEqual(["", false]);
  });

  test("copies the post ID and tags with a message naming them", async() => {
    const { view, copyText, openAt } = setup(["solo"]);

    openAt(0);
    await chooseTagItem(view, "solo", "Copy");
    clickByText(view, "button", "1");
    clickByText(view, "[role^=menuitem]", "Copy");
    expect(copyText.mock.calls).toEqual([["solo", "Copied solo"], ["1", "Copied ID 1"]]);
  });

  test("opens the post page of the favorite it shows from the ID menu", async() => {
    const { view, openPostPage, openAt } = setup(["solo"]);

    openAt(0);
    await flushMicrotasks();
    clickByText(view, "button", "1");
    clickByText(view, "[role^=menuitem]", "Post Page");
    expect(openPostPage.mock.calls.map(([favorite]) => favorite.id)).toEqual(["1"]);
  });

  test("opens the Rule34 search and wiki pages of a tag", async() => {
    const { view, open, openAt } = setup(["solo"]);

    openAt(0);
    await chooseTagItem(view, "solo", "Search Rule34");
    await chooseTagItem(view, "solo", "Rule34 Wiki");
    expect(open.mock.calls).toEqual([["search/solo"], ["wiki/solo"]]);
  });

  test("starts a fresh search each time it opens, so the next filter opens a new tab", async() => {
    const { favoritesLightbox, favoritesWorkspace, scheduler, view, openAt } = setup(["smile solo", "smile", "solo"]);

    openAt(0);
    await chooseTagItem(view, "smile", "Include2");
    favoritesLightbox.close();
    scheduler.advance(LONGER_THAN_ANY_DELAY);
    openAt(0);
    await chooseTagItem(view, "solo", "Exclude1");
    expect(favoritesWorkspace.tabManager.tabs.peek().map(tab => tab.value.session.query.peek())).toEqual(["", "smile", "smile -solo"]);
  });

  test("reveals the favorite it closes on", () => {
    const { favoritesWorkspace, view, openAt } = setup(["solo", "solo", "solo"]);
    const tile = document.createElement("div");
    const scrollIntoView = vi.fn();

    tile.scrollIntoView = scrollIntoView;
    favoritesWorkspace.tabManager.tabs.peek().find(tab => tab.id === favoritesWorkspace.activeTabId.peek())!.value.tileLocator.attach(() => tile);
    openAt(2);
    view.dispatchEvent(new MouseEvent("mousedown", { button: 2, bubbles: true, view: window }));
    expect(scrollIntoView).toHaveBeenCalledOnce();
  });
});
