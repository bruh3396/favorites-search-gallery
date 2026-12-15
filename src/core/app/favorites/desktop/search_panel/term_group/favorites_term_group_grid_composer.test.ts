import { DEFAULT_FAVORITES_SEARCH_OPTIONS, FavoritesSearchOptions } from "@/core/features/favorites/search/favorites_search_options";
import { DEFAULT_FAVORITES_TAB_VIEW, FavoritesTabView } from "@/core/app/favorites/workspace/favorites_tab_view";
import { Mock, describe, expect, onTestFinished, test, vi } from "vitest";
import { FAVORITES_APP_STORAGE_SCHEMA } from "@/core/app/favorites/desktop/favorites_app_storage_schema";
import { FavoritesCollection } from "@/core/features/favorites/collection/favorites_collection";
import { FavoritesSearch } from "@/core/features/favorites/search/favorites_search";
import { FavoritesSearchIndex } from "@/core/features/favorites/search/favorites_search_index";
import { MemoryClient } from "@/adapters/memory/client/memory_client";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { MemoryNavigator } from "@/adapters/memory/ports/navigator/memory_navigator";
import { MemoryRemoteMedia } from "@/adapters/memory/ports/remote_media/memory_remote_media";
import { MemoryRemotePages } from "@/adapters/memory/ports/remote_pages/memory_remote_pages";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { MemorySizeObserver } from "@/adapters/memory/ports/size_observer/memory_size_observer";
import { Post } from "@/core/domain/post/post";
import { Signal } from "@/core/utils/reactive/signal";
import { StringInterner } from "@/core/utils/string/string_interner";
import { TermGroupCellClass } from "@/core/app/favorites/desktop/search_panel/term_group/term_group_cell";
import { TermGroupSortKey } from "@/core/app/favorites/workspace/term_group_sort_key";
import { ThumbnailLoader } from "@/core/features/thumbnails/thumbnail_loader";
import { ThumbnailQuality } from "@/core/features/thumbnails/thumbnail_quality";
import { TileClass } from "@/core/ui/post_grid/tile/tile";
import { VirtualGridClass } from "@/core/ui/virtual_grid/virtual_grid";
import { VirtualGridHandle } from "@/core/ui/virtual_grid/virtual_grid_handle";
import { buildFavoritesSearch } from "@/core/features/favorites/testing/favorites_search_builder";
import { composeFavoritesTermGroupGrid } from "@/core/app/favorites/desktop/search_panel/term_group/favorites_term_group_grid_composer";
import { createPost } from "@/testing/post";
import { createStoredTree } from "@/core/utils/storage/stored_tree";
import { doNothing } from "@/core/utils/function/function_utilities";
import { render } from "@/core/ui/h/h";

const SHOWN_SIZE = { width: 1_000, height: 10_000 };
const ARTISTS = ["painter", "sculptor"];
const POSTS = [createPost({ id: "1", tags: "painter sculptor" }), createPost({ id: "2", tags: "painter" })];

type OpenTab = (favoritesSearchOptions: FavoritesSearchOptions, favoritesTabView: FavoritesTabView) => void;

interface Setup {
  element: HTMLElement;
  favoritesSearch: FavoritesSearch;
  groupSortKey: Signal<TermGroupSortKey>;
  isGroupSortAscending: Signal<boolean>;
  navigator: MemoryNavigator;
  openSplitViewTab: Mock<OpenTab>;
  openActiveTab: Mock<OpenTab>;
  searchInMatchingTab: Mock<(query: string) => void>;
  copyText: Mock<(text: string, message: string) => void>;
  thumbnailPrefetch: Mock<ThumbnailLoader["prefetch"]>;
}

interface SetupOptions {
  query?: string;
  artists?: readonly string[];
  viewportHeight?: number;
  columnCount?: number;
  thumbnailQuality?: ThumbnailQuality;
}

function setup(
  posts: Post[] = POSTS,
  { query = "", artists = ARTISTS, viewportHeight = SHOWN_SIZE.height, columnCount, thumbnailQuality }: SetupOptions = {}
): Setup {
  const favoritesSearchIndex = new FavoritesSearchIndex(new StringInterner());

  favoritesSearchIndex.rebuild(new FavoritesCollection(new StringInterner()).append(posts));
  const favoritesSearch = buildFavoritesSearch(favoritesSearchIndex, { query });

  favoritesSearch.start();
  const { grid: favoritesGridPreferences } = createStoredTree(FAVORITES_APP_STORAGE_SCHEMA.preferences, new MemoryLocalKeyedValues(), ["favorites"]).favorites;

  if (columnCount !== undefined) {
    favoritesGridPreferences.columnCount.set(columnCount);
  }

  if (thumbnailQuality !== undefined) {
    favoritesGridPreferences.thumbnailQuality.set(thumbnailQuality);
  }
  const sizeObserver = new MemorySizeObserver();
  const scrollContainer = document.createElement("div");
  const groupSortKey = new Signal<TermGroupSortKey>("count");
  const isGroupSortAscending = new Signal(false);
  const navigator = new MemoryNavigator();
  const openSplitViewTab = vi.fn<OpenTab>();
  const openActiveTab = vi.fn<OpenTab>();
  const searchInMatchingTab = vi.fn<(query: string) => void>();
  const copyText = vi.fn<(text: string, message: string) => void>();
  const thumbnailPrefetch = vi.fn<ThumbnailLoader["prefetch"]>();
  const { result: element, dispose } = render(document, () => composeFavoritesTermGroupGrid({ tagCategory: "artist" }, {
    groupedVirtualGridHandle: new VirtualGridHandle(),
    favoritesSearch,
    termGroups: new Signal(favoritesSearchIndex.groupFavoritesByTag(artists, favoritesSearch.matchedFavorites.value)),
    groupSortKey,
    isGroupSortAscending,
    favoritesService: {
      countFavoritesWithTag: tag => favoritesSearchIndex.countFavoritesWithTag(tag)
    },
    favoritesGridPreferences,
    mediaResolver: { readMedia: () => undefined },
    remotePages: new MemoryRemotePages(new MemoryClient([])),
    navigator,
    visibilityObserver: { observe: () => doNothing },
    remoteMedia: new MemoryRemoteMedia(),
    thumbnailLoader: { load: () => new Promise<undefined>(() => undefined), prefetch: thumbnailPrefetch },
    paused: new Signal(false),
    openSplitViewTab,
    openActiveTab,
    searchInMatchingTab,
    copyText,
    scrollContainer,
    sizeObserver,
    scheduler: new MemoryScheduler()
  }));

  document.body.append(element);
  onTestFinished(() => {
    dispose();
    element.remove();
  });
  element.getBoundingClientRect = (): DOMRect => ({ top: 0 }) as DOMRect;
  sizeObserver.resize(element, { width: SHOWN_SIZE.width, height: 0 });
  sizeObserver.resize(scrollContainer, { width: SHOWN_SIZE.width, height: viewportHeight });
  return {
    element, favoritesSearch, groupSortKey, isGroupSortAscending, navigator, openSplitViewTab, openActiveTab, searchInMatchingTab, copyText, thumbnailPrefetch
  };
}

function readCells(element: HTMLElement): string[] {
  return [...element.querySelectorAll(`.${TermGroupCellClass.root}`)].map(cell => [
    cell.querySelector(`.${TermGroupCellClass.term}`)!.textContent,
    cell.querySelector(`.${TermGroupCellClass.count}`)!.textContent
  ].join(" "));
}

function queryCell(element: HTMLElement, term: string): HTMLElement {
  return [...element.querySelectorAll<HTMLElement>(`.${VirtualGridClass.cell}`)]
    .find(cell => cell.querySelector(`.${TermGroupCellClass.term}`)!.textContent === term)!;
}

function openMenu(element: HTMLElement, term: string): string[] {
  queryCell(element, term).dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, composed: true }));
  return [...document.querySelectorAll("[role=menu] > li")].map(item => item.textContent ?? "");
}

function readOpenedTabs(openTab: Mock<OpenTab>): [string, FavoritesTabView][] {
  return openTab.mock.calls.map(([favoritesSearchOptions, favoritesTabView]) => [favoritesSearchOptions.query, favoritesTabView]);
}

function chooseMenuItem(label: string): void {
  const items = [...document.querySelectorAll<HTMLElement>("[role=menu] > li")];

  (items.find(item => item.textContent === label) ?? items.find(item => item.textContent?.startsWith(label)))!.click();
}

describe("composeFavoritesTermGroupGrid", () => {
  test("draws a cell for each term group, most favorites first", () => {
    expect(readCells(setup().element)).toEqual(["painter 2", "sculptor 1"]);
  });

  test("follows the tab's group sort", () => {
    const { element, groupSortKey, isGroupSortAscending } = setup();
    const descendingByCount = readCells(element);

    isGroupSortAscending.value = true;
    const ascendingByCount = readCells(element);

    groupSortKey.value = "name";
    expect([descendingByCount, ascendingByCount, readCells(element)]).toEqual([
      ["painter 2", "sculptor 1"],
      ["sculptor 1", "painter 2"],
      ["painter 2", "sculptor 1"]
    ]);
  });

  test("links each cell's tile to the site's search for the tab's query and its tag", () => {
    const link = queryCell(setup(POSTS, { query: "sculptor" }).element, "painter").querySelector<HTMLAnchorElement>(`.${TileClass.link}`)!;

    link.dispatchEvent(new Event("pointerdown"));
    expect(link.getAttribute("href")).toBe("#search-sculptor%20painter");
  });

  test("opens the tab's search narrowed to a clicked tag in the split view", () => {
    const { element, openSplitViewTab } = setup(POSTS, { query: "sculptor" });

    queryCell(element, "painter").querySelector<HTMLAnchorElement>(`.${TileClass.link}`)!.click();
    expect(readOpenedTabs(openSplitViewTab)).toEqual([["sculptor painter", DEFAULT_FAVORITES_TAB_VIEW]]);
  });

  test("lists a tag's actions, headed by the tag", () => {
    expect(openMenu(setup().element, "painter")).toEqual([
      "painter", "Open in Split View2", "Open in New Tab", "Exclude From This Tab", "Search2",
      "Artists", "Characters", "Copyright", "Metadata", "Copy", "Search Rule34Middle", "Rule34 Wiki"
    ]);
  });

  test.each<[string, "openSplitViewTab" | "openActiveTab"]>([
    ["Open in Split View", "openSplitViewTab"],
    ["Open in New Tab", "openActiveTab"]
  ])("opens the tab's search narrowed to the tag from %s", (label, openTab) => {
    const { element, [openTab]: openTabMock } = setup(POSTS, { query: "sculptor" });

    openMenu(element, "painter");
    chooseMenuItem(label);
    expect(readOpenedTabs(openTabMock)).toEqual([["sculptor painter", DEFAULT_FAVORITES_TAB_VIEW]]);
  });

  test("excludes the tag from this tab's search", () => {
    const { element, favoritesSearch } = setup(POSTS, { query: "sculptor" });

    openMenu(element, "painter");
    chooseMenuItem("Exclude From This Tab");
    expect(favoritesSearch.options.value.query).toBe("sculptor -painter");
  });

  test("searches the tag in the matching tab", () => {
    const { element, searchInMatchingTab } = setup();

    openMenu(element, "painter");
    chooseMenuItem("Search");
    expect(searchInMatchingTab).toHaveBeenCalledExactlyOnceWith("painter");
  });

  test("opens a new tab searching the tag, grouped by the chosen category", () => {
    const { element, openActiveTab } = setup(POSTS, { query: "sculptor" });

    openMenu(element, "painter");
    chooseMenuItem("Characters");
    expect(openActiveTab).toHaveBeenCalledExactlyOnceWith(
      { ...DEFAULT_FAVORITES_SEARCH_OPTIONS, query: "painter" },
      { ...DEFAULT_FAVORITES_TAB_VIEW, groupedTagCategory: "character" }
    );
  });

  test("copies the tag", () => {
    const { element, copyText } = setup();

    openMenu(element, "painter");
    chooseMenuItem("Copy");
    expect(copyText).toHaveBeenCalledExactlyOnceWith("painter", "Copied painter");
  });

  test("prefetches the thumbnails of the cells ahead of the viewport at few enough columns", () => {
    const artists = Array.from({ length: 60 }, (_, index) => `artist_${index}`);
    const posts = artists.map((artist, index) => createPost({ id: String(index), tags: artist, media: { kind: "image", locator: artist } }));
    const { thumbnailPrefetch } = setup(posts, { artists, viewportHeight: 1, columnCount: 4, thumbnailQuality: "high" });
    const prefetchedLocators = thumbnailPrefetch.mock.calls.flatMap(([thumbnailRequests]) => thumbnailRequests.map(({ media }) => media.locator));

    expect(prefetchedLocators.length > 0 && prefetchedLocators.every(locator => artists.includes(locator))).toBe(true);
  });

  test.each([
    ["Search Rule34", "#search-sculptor%20painter"],
    ["Rule34 Wiki", "#wiki-painter"]
  ])("opens %s for the tag", (label, url) => {
    const { element, navigator } = setup(POSTS, { query: "sculptor" });

    openMenu(element, "painter");
    chooseMenuItem(label);
    expect(navigator.opened).toEqual([url]);
  });
});
