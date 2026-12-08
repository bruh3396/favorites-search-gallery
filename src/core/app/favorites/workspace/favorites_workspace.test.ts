import { DEFAULT_FAVORITES_SEARCH_OPTIONS, FavoritesSearchOptions } from "@/core/features/favorites/search/favorites_search_options";
import { DEFAULT_FAVORITES_WORKSPACE_SNAPSHOT, FAVORITES_WORKSPACE_SNAPSHOT_CODEC } from "@/core/app/favorites/workspace/favorites_workspace_snapshot";
import { FavoritesTab, createFavoritesTab } from "@/core/app/favorites/workspace/favorites_tab";
import { Mock, describe, expect, test, vi } from "vitest";
import { DEFAULT_FAVORITES_TAB_VIEW } from "@/core/app/favorites/workspace/favorites_tab_view";
import { FavoritesCollection } from "@/core/features/favorites/collection/favorites_collection";
import { FavoritesSearchIndex } from "@/core/features/favorites/search/favorites_search_index";
import { FavoritesWorkspace } from "@/core/app/favorites/workspace/favorites_workspace";
import { KeyedStoredValue } from "@/core/utils/storage/keyed_stored_value";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { MemoryRandomSource } from "@/adapters/memory/ports/random_source/memory_random_source";
import { Post } from "@/core/domain/post/post";
import { StringInterner } from "@/core/utils/string/string_interner";
import { buildFavoritesSearch } from "@/core/features/favorites/testing/favorites_search_builder";
import { createPost } from "@/testing/post";
import { createVirtualGridControls } from "@/core/ui/virtual_grid/testing/virtual_grid_controls";
import { effect } from "@/core/utils/reactive/signal";

interface Setup {
  favoritesWorkspace: FavoritesWorkspace;
  localKeyedValues: MemoryLocalKeyedValues;
}

function createWorkspace(localKeyedValues: MemoryLocalKeyedValues, posts: Post[] = []): FavoritesWorkspace {
  const favoritesSearchIndex = new FavoritesSearchIndex(new StringInterner());

  favoritesSearchIndex.rebuild(new FavoritesCollection(new StringInterner()).append(posts));
  return new FavoritesWorkspace({
    favoritesWorkspaceSnapshot: new KeyedStoredValue(
      { key: "workspace", defaultValue: DEFAULT_FAVORITES_WORKSPACE_SNAPSHOT },
      { storedValueStorage: localKeyedValues, codec: FAVORITES_WORKSPACE_SNAPSHOT_CODEC }
    ),
    createTab: (favoritesSearchOptions, favoritesTabView): FavoritesTab => {
      const favoritesSearch = buildFavoritesSearch(favoritesSearchIndex, favoritesSearchOptions);

      vi.spyOn(favoritesSearch, "start");
      return createFavoritesTab({ pageSize: 2 }, favoritesSearch, favoritesTabView);
    },
    randomSource: new MemoryRandomSource([0.25, 0.5])
  });
}

function setup(stored?: unknown): Setup {
  const localKeyedValues = new MemoryLocalKeyedValues();

  if (stored !== undefined) {
    localKeyedValues.set("workspace", stored);
  }
  return { favoritesWorkspace: createWorkspace(localKeyedValues), localKeyedValues };
}

function createStoredWorkspace(queries: readonly string[], activeIndex = 0): unknown {
  const snapshots = queries.map(query => ({ favoritesSearchOptions: { ...DEFAULT_FAVORITES_SEARCH_OPTIONS, query } }));
  return { tabGroupSnapshots: [{ snapshots, activeIndex }] };
}

function createWorkspaceWithFavorites(count: number): FavoritesWorkspace {
  const posts = Array.from({ length: count }, (_, index) => createPost({ id: String(index + 1) }));
  return createWorkspace(new MemoryLocalKeyedValues(), posts);
}

function findActiveFavoritesTab(favoritesWorkspace: FavoritesWorkspace): FavoritesTab {
  return favoritesWorkspace.tabManager.tabs.value.find(tab => tab.id === favoritesWorkspace.activeTabId.value)!.value;
}

interface AttachedTile {
  tile: HTMLElement;
  scrollToIndex: Mock<(index: number, scrollBlock: ScrollLogicalPosition) => void>;
}

function attachTile(favoritesWorkspace: FavoritesWorkspace): AttachedTile {
  const tile = document.createElement("div");
  const scrollToIndex = vi.fn<(index: number, scrollBlock: ScrollLogicalPosition) => void>();

  findActiveFavoritesTab(favoritesWorkspace).virtualGridHandle.attach(createVirtualGridControls({ scrollToIndex, locate: () => tile }));
  return { tile, scrollToIndex };
}

function readFavoritesSearchOptions(favoritesWorkspace: FavoritesWorkspace): FavoritesSearchOptions[] {
  return favoritesWorkspace.tabManager.tabs.value.map(tab => tab.value.search.options.value);
}

function readQueries(favoritesWorkspace: FavoritesWorkspace): string[] {
  return readFavoritesSearchOptions(favoritesWorkspace).map(favoritesSearchOptions => favoritesSearchOptions.query);
}

function readActiveIndex(favoritesWorkspace: FavoritesWorkspace): number {
  return favoritesWorkspace.tabManager.tabs.value.findIndex(tab => tab.id === favoritesWorkspace.activeTabId.value);
}

describe("FavoritesWorkspace", () => {
  test("opens one blank tab when nothing was saved", () => {
    const { favoritesWorkspace } = setup();

    expect(readFavoritesSearchOptions(favoritesWorkspace)).toEqual([DEFAULT_FAVORITES_SEARCH_OPTIONS]);
  });

  test("restores the saved tabs with the saved one active, starting only that one", () => {
    const { favoritesWorkspace } = setup(createStoredWorkspace(["apple", "banana"], 1));
    const [appleFavoritesTab, bananaFavoritesTab] = favoritesWorkspace.tabManager.tabs.value.map(tab => tab.value);

    expect(readQueries(favoritesWorkspace)).toEqual(["apple", "banana"]);
    expect(favoritesWorkspace.activeFavoritesSearch.value).toBe(bananaFavoritesTab.search);
    expect([appleFavoritesTab.search.start, bananaFavoritesTab.search.start].map(start => vi.mocked(start).mock.calls.length)).toEqual([0, 1]);
  });

  test("starts a tab's search once it is activated", () => {
    const { favoritesWorkspace } = setup(createStoredWorkspace(["apple", "banana"]));
    const bananaTab = favoritesWorkspace.tabManager.tabs.value[1];

    favoritesWorkspace.tabManager.activate(bananaTab.id);
    expect(bananaTab.value.search.start).toHaveBeenCalledOnce();
  });

  test("treats the first tab as active while the active tab is closed outside a batch", () => {
    const { favoritesWorkspace } = setup(createStoredWorkspace(["apple", "banana"]));
    const activeTabQueries: string[] = [];

    effect(() => activeTabQueries.push(favoritesWorkspace.activeFavoritesSearch.value.options.value.query));
    favoritesWorkspace.tabManager.close(favoritesWorkspace.tabManager.tabs.value[0].id);
    expect(activeTabQueries).toEqual(["apple", "banana"]);
  });

  test("saves the tabs and which one is active as they change", () => {
    const { favoritesWorkspace, localKeyedValues } = setup(createStoredWorkspace(["apple"]));

    favoritesWorkspace.activeFavoritesSearch.value.submit("cherry");
    favoritesWorkspace.openBlankTab();
    const reopenedFavoritesWorkspace = createWorkspace(localKeyedValues);

    expect(readQueries(reopenedFavoritesWorkspace)).toEqual(["cherry", ""]);
    expect(readActiveIndex(reopenedFavoritesWorkspace)).toBe(1);
  });

  test("saves each tab's view as it changes", () => {
    const { favoritesWorkspace, localKeyedValues } = setup(createStoredWorkspace(["apple", "banana"]));
    const bananaFavoritesTab = favoritesWorkspace.tabManager.tabs.value[1].value;

    bananaFavoritesTab.groupedTagCategory.value = "artist";
    bananaFavoritesTab.groupSortKey.value = "name";
    const reopenedFavoritesWorkspace = createWorkspace(localKeyedValues);

    expect(reopenedFavoritesWorkspace.tabManager.tabs.value.map(tab => tab.value.view.value)).toEqual([
      DEFAULT_FAVORITES_TAB_VIEW,
      { ...DEFAULT_FAVORITES_TAB_VIEW, groupedTagCategory: "artist", groupSortKey: "name" }
    ]);
  });

  describe("openBlankTab", () => {
    test("opens an active tab with the default search options and a drawn seed", () => {
      const { favoritesWorkspace } = setup(createStoredWorkspace(["apple"]));

      favoritesWorkspace.openBlankTab();
      expect(favoritesWorkspace.activeFavoritesSearch.value.options.value).toEqual({ ...DEFAULT_FAVORITES_SEARCH_OPTIONS, shuffleSeed: 2 ** 30 });
    });

    test("draws a different seed for each tab", () => {
      const { favoritesWorkspace } = setup(createStoredWorkspace(["apple"]));

      favoritesWorkspace.openBlankTab();
      favoritesWorkspace.openBlankTab();
      expect(readFavoritesSearchOptions(favoritesWorkspace).map(favoritesSearchOptions => favoritesSearchOptions.shuffleSeed)).toEqual([0, 2 ** 30, 2 ** 31]);
    });

    test("leaves the new tab's search unfocused", () => {
      const { favoritesWorkspace } = setup();
      const requestedFavoritesTabs: FavoritesTab[] = [];

      effect(() => {
        const favoritesTab = findActiveFavoritesTab(favoritesWorkspace);

        favoritesTab.focusSearch.on(() => requestedFavoritesTabs.push(favoritesTab));
      });
      favoritesWorkspace.openBlankTab();
      expect(requestedFavoritesTabs).toEqual([]);
    });
  });

  describe("matchedFavorites", () => {
    test("follows the active tab's matches", () => {
      const favoritesWorkspace = createWorkspaceWithFavorites(3);
      const matchCounts = [favoritesWorkspace.matchedFavorites.value.length];

      favoritesWorkspace.searchInNewTab("missing");
      matchCounts.push(favoritesWorkspace.matchedFavorites.value.length);
      expect(matchCounts).toEqual([3, 0]);
    });
  });

  describe("focusSearch", () => {
    test("asks the active tab to focus its search", () => {
      const { favoritesWorkspace } = setup(createStoredWorkspace(["apple", "banana"], 1));
      const onFocusSearch = vi.fn();

      findActiveFavoritesTab(favoritesWorkspace).focusSearch.on(onFocusSearch);
      favoritesWorkspace.focusSearch();
      expect(onFocusSearch).toHaveBeenCalledOnce();
    });
  });

  describe("activateRelativeTab", () => {
    test("activates the tab the offset away, wrapping around", () => {
      const { favoritesWorkspace } = setup(createStoredWorkspace(["apple", "banana", "cherry"]));

      favoritesWorkspace.activateRelativeTab(-1);
      expect(readActiveIndex(favoritesWorkspace)).toBe(2);
    });
  });

  describe("closeActiveTab", () => {
    test("closes the active tab, keeping the others", () => {
      const { favoritesWorkspace } = setup(createStoredWorkspace(["apple", "banana", "cherry"], 1));

      favoritesWorkspace.closeActiveTab();
      expect(readQueries(favoritesWorkspace)).toEqual(["apple", "cherry"]);
    });

    test("closes the split view tab when it is active, keeping the strip's tabs", () => {
      const { favoritesWorkspace } = setup(createStoredWorkspace(["apple"]));

      favoritesWorkspace.toggleSplitViewTab();
      favoritesWorkspace.closeActiveTab();
      expect([favoritesWorkspace.splitViewFavoritesTab.peek(), readQueries(favoritesWorkspace)]).toEqual([null, ["apple"]]);
    });
  });

  describe("searchInNewTab", () => {
    test("opens an active tab searching the query with a drawn seed, keeping the other tabs", () => {
      const { favoritesWorkspace } = setup(createStoredWorkspace(["apple"]));

      favoritesWorkspace.searchInNewTab("banana");
      expect([readQueries(favoritesWorkspace), favoritesWorkspace.activeFavoritesSearch.value.options.value])
        .toEqual([["apple", "banana"], { ...DEFAULT_FAVORITES_SEARCH_OPTIONS, query: "banana", shuffleSeed: 2 ** 30 }]);
    });

    test("returns the new tab's id", () => {
      const { favoritesWorkspace } = setup(createStoredWorkspace(["apple"]));

      expect(favoritesWorkspace.searchInNewTab("banana")).toBe(favoritesWorkspace.activeTabId.peek());
    });
  });

  describe("openActiveTab", () => {
    test("opens an active tab with the given search options, returning its id", () => {
      const { favoritesWorkspace } = setup(createStoredWorkspace(["apple"]));
      const favoritesSearchOptions = { ...DEFAULT_FAVORITES_SEARCH_OPTIONS, query: "banana", isSortAscending: true };
      const tabId = favoritesWorkspace.openActiveTab(favoritesSearchOptions);

      expect([readFavoritesSearchOptions(favoritesWorkspace)[1], favoritesWorkspace.activeTabId.peek()]).toEqual([favoritesSearchOptions, tabId]);
    });
  });

  describe("searchInTab", () => {
    test("searches the query in the tab and activates it", () => {
      const { favoritesWorkspace } = setup(createStoredWorkspace(["apple", "banana"]));
      const bananaTabId = favoritesWorkspace.tabManager.tabs.peek()[1].id;

      favoritesWorkspace.searchInTab(bananaTabId, "cherry");
      expect([readQueries(favoritesWorkspace), favoritesWorkspace.activeTabId.peek()]).toEqual([["apple", "cherry"], bananaTabId]);
    });
  });

  describe("findMatchingTabId", () => {
    test("returns the id of a tab searching the query with default options", () => {
      const { favoritesWorkspace } = setup(createStoredWorkspace(["apple", "banana"]));

      expect(favoritesWorkspace.findMatchingTabId("banana")).toBe(favoritesWorkspace.tabManager.tabs.peek()[1].id);
    });

    test("returns undefined when no tab matches", () => {
      const { favoritesWorkspace } = setup(createStoredWorkspace(["apple"]));

      expect(favoritesWorkspace.findMatchingTabId("banana")).toBeUndefined();
    });
  });

  describe("isPlainSearch", () => {
    test("tells whether the active tab searches the query with default options", () => {
      const { favoritesWorkspace } = setup(createStoredWorkspace(["apple", "banana"]));

      favoritesWorkspace.activateTab(favoritesWorkspace.tabManager.tabs.peek()[1].id);
      expect([favoritesWorkspace.isPlainSearch("banana"), favoritesWorkspace.isPlainSearch("apple")]).toEqual([true, false]);
    });
  });

  describe("hasTab", () => {
    test("tells whether a tab is open", () => {
      const { favoritesWorkspace } = setup(createStoredWorkspace(["apple", "banana"]));
      const bananaTabId = favoritesWorkspace.tabManager.tabs.peek()[1].id;
      const isOpenBeforeClose = favoritesWorkspace.hasTab(bananaTabId);

      favoritesWorkspace.closeTabs([bananaTabId]);
      expect([isOpenBeforeClose, favoritesWorkspace.hasTab(bananaTabId)]).toEqual([true, false]);
    });

    test("tells whether the split view tab is open", () => {
      const { favoritesWorkspace } = setup(createStoredWorkspace(["apple"]));

      favoritesWorkspace.toggleSplitViewTab();
      const splitViewTabId = favoritesWorkspace.activeTabId.peek();
      const isOpenBeforeClose = favoritesWorkspace.hasTab(splitViewTabId);

      favoritesWorkspace.closeSplitViewTab();
      expect([isOpenBeforeClose, favoritesWorkspace.hasTab(splitViewTabId)]).toEqual([true, false]);
    });
  });

  describe("activateTab", () => {
    test("makes the tab active", () => {
      const { favoritesWorkspace } = setup(createStoredWorkspace(["apple", "banana"]));
      const bananaTabId = favoritesWorkspace.tabManager.tabs.peek()[1].id;

      favoritesWorkspace.activateTab(bananaTabId);
      expect(favoritesWorkspace.activeTabId.peek()).toBe(bananaTabId);
    });

    test("makes a strip tab active over a focused split view tab", () => {
      const { favoritesWorkspace } = setup(createStoredWorkspace(["apple", "banana"]));

      favoritesWorkspace.toggleSplitViewTab();
      favoritesWorkspace.activateTab(favoritesWorkspace.tabManager.tabs.peek()[0].id);
      expect(favoritesWorkspace.activeFavoritesSearch.peek().query.peek()).toBe("apple");
    });

    test("makes the split view tab active again by its id", () => {
      const { favoritesWorkspace } = setup(createStoredWorkspace(["apple"]));

      favoritesWorkspace.toggleSplitViewTab();
      favoritesWorkspace.activateTab(favoritesWorkspace.tabManager.tabs.peek()[0].id);
      favoritesWorkspace.activateTab("splitView");
      expect(favoritesWorkspace.activeFavoritesTab.peek()).toBe(favoritesWorkspace.splitViewFavoritesTab.peek());
    });
  });

  describe("readSearchOptions", () => {
    test("returns the tab's search options", () => {
      const { favoritesWorkspace } = setup(createStoredWorkspace(["apple", "banana"]));

      const bananaTabId = favoritesWorkspace.tabManager.tabs.peek()[1].id;

      expect(favoritesWorkspace.readSearchOptions(bananaTabId)).toEqual({ ...DEFAULT_FAVORITES_SEARCH_OPTIONS, query: "banana" });
    });
  });

  describe("updateSearchOptions", () => {
    test("changes the given search options of the tab, keeping the others", () => {
      const { favoritesWorkspace } = setup(createStoredWorkspace(["apple", "banana"]));

      favoritesWorkspace.updateSearchOptions(favoritesWorkspace.tabManager.tabs.peek()[1].id, { query: "cherry", isSortAscending: true });
      expect(readFavoritesSearchOptions(favoritesWorkspace)).toEqual([
        { ...DEFAULT_FAVORITES_SEARCH_OPTIONS, query: "apple" },
        { ...DEFAULT_FAVORITES_SEARCH_OPTIONS, query: "cherry", isSortAscending: true }
      ]);
    });
  });

  describe("countMatchedFavorites", () => {
    test("counts the favorites the search options would match", () => {
      const favoritesWorkspace = createWorkspaceWithFavorites(3);

      expect(favoritesWorkspace.countMatchedFavorites(DEFAULT_FAVORITES_SEARCH_OPTIONS)).toBe(3);
    });
  });

  describe("searchInMatchingTab", () => {
    test("activates a tab searching the query with default options, whatever its seed", () => {
      const { favoritesWorkspace } = setup(createStoredWorkspace(["", "apple"]));

      favoritesWorkspace.searchInMatchingTab("");
      expect([readQueries(favoritesWorkspace), readActiveIndex(favoritesWorkspace)]).toEqual([["", "apple"], 0]);
    });

    test("opens an active tab when no tab searches the query with default options", () => {
      const { favoritesWorkspace } = setup(createStoredWorkspace(["", "apple"]));

      favoritesWorkspace.tabManager.tabs.peek()[0].value.search.updateOptions({ isSortAscending: true });
      favoritesWorkspace.searchInMatchingTab("");
      expect([readQueries(favoritesWorkspace), readActiveIndex(favoritesWorkspace)]).toEqual([["", "apple", ""], 2]);
    });
  });

  describe("duplicateTab", () => {
    test("opens an active copy of the tab's search right after it", () => {
      const { favoritesWorkspace } = setup(createStoredWorkspace(["apple", "banana"]));
      const appleTab = favoritesWorkspace.tabManager.tabs.value[0];

      appleTab.value.search.submit("cherry");
      favoritesWorkspace.duplicateTab(appleTab.id);
      expect([readFavoritesSearchOptions(favoritesWorkspace)[1], readQueries(favoritesWorkspace), readActiveIndex(favoritesWorkspace)])
        .toEqual([appleTab.value.search.options.value, ["cherry", "cherry", "banana"], 1]);
    });

    test("copies the tab's view", () => {
      const { favoritesWorkspace } = setup(createStoredWorkspace(["apple"]));
      const appleTab = favoritesWorkspace.tabManager.tabs.value[0];

      appleTab.value.groupedTagCategory.value = "character";
      favoritesWorkspace.duplicateTab(appleTab.id);
      expect(favoritesWorkspace.tabManager.tabs.value[1].value.view.value).toEqual(appleTab.value.view.value);
    });
  });

  describe("closeTabs", () => {
    test("closes the given tabs", () => {
      const { favoritesWorkspace } = setup(createStoredWorkspace(["apple", "banana", "cherry"]));
      const [appleTab, , cherryTab] = favoritesWorkspace.tabManager.tabs.value;

      favoritesWorkspace.closeTabs([appleTab.id, cherryTab.id]);
      expect(readQueries(favoritesWorkspace)).toEqual(["banana"]);
    });

    test("leaves one active blank tab when closing every tab", () => {
      const { favoritesWorkspace } = setup(createStoredWorkspace(["apple", "banana"]));

      favoritesWorkspace.closeTabs(favoritesWorkspace.tabManager.tabs.value.map(tab => tab.id));
      expect([readFavoritesSearchOptions(favoritesWorkspace), readActiveIndex(favoritesWorkspace)])
        .toEqual([[{ ...DEFAULT_FAVORITES_SEARCH_OPTIONS, shuffleSeed: 2 ** 30 }], 0]);
    });

    test("disposes the closed tabs' searches", () => {
      const { favoritesWorkspace } = setup(createStoredWorkspace(["apple", "banana"]));
      const searches = favoritesWorkspace.tabManager.tabs.value.map(tab => vi.spyOn(tab.value.search, "dispose"));

      favoritesWorkspace.closeTabs(favoritesWorkspace.tabManager.tabs.value.map(tab => tab.id));
      expect(searches.map(dispose => dispose.mock.calls.length)).toEqual([1, 1]);
    });
  });

  describe("closeAllTabs", () => {
    test("closes every tab, leaving one active blank tab", () => {
      const { favoritesWorkspace } = setup(createStoredWorkspace(["apple", "banana"]));

      favoritesWorkspace.closeAllTabs();
      expect([readFavoritesSearchOptions(favoritesWorkspace), readActiveIndex(favoritesWorkspace)])
        .toEqual([[{ ...DEFAULT_FAVORITES_SEARCH_OPTIONS, shuffleSeed: 2 ** 30 }], 0]);
    });
  });

  describe("toggleSplitViewTab", () => {
    test("opens the split view tab as the active tab", () => {
      const { favoritesWorkspace } = setup(createStoredWorkspace(["apple"]));

      favoritesWorkspace.toggleSplitViewTab();
      expect([favoritesWorkspace.activeFavoritesTab.peek(), favoritesWorkspace.activeTabId.peek()])
        .toEqual([favoritesWorkspace.splitViewFavoritesTab.peek(), "splitView"]);
    });

    test("closes an open split view tab, making the strip's tab active again", () => {
      const { favoritesWorkspace } = setup(createStoredWorkspace(["apple"]));

      favoritesWorkspace.toggleSplitViewTab();
      favoritesWorkspace.toggleSplitViewTab();
      expect([favoritesWorkspace.splitViewFavoritesTab.peek(), favoritesWorkspace.activeFavoritesSearch.peek().query.peek()]).toEqual([null, "apple"]);
    });
  });

  describe("closeSplitViewTab", () => {
    test("closes the split view tab, keeping the strip's tabs", () => {
      const { favoritesWorkspace } = setup(createStoredWorkspace(["apple"]));

      favoritesWorkspace.toggleSplitViewTab();
      favoritesWorkspace.closeSplitViewTab();
      expect([favoritesWorkspace.splitViewFavoritesTab.peek(), readQueries(favoritesWorkspace)]).toEqual([null, ["apple"]]);
    });
  });

  describe("splitViewTabActive", () => {
    test("holds only while an open split view tab is focused", () => {
      const { favoritesWorkspace } = setup(createStoredWorkspace(["apple"]));
      const splitViewTabActiveStates = [favoritesWorkspace.splitViewTabActive.peek()];

      favoritesWorkspace.focusSplitViewTab();
      splitViewTabActiveStates.push(favoritesWorkspace.splitViewTabActive.peek());
      favoritesWorkspace.toggleSplitViewTab();
      splitViewTabActiveStates.push(favoritesWorkspace.splitViewTabActive.peek());
      favoritesWorkspace.blurSplitViewTab();
      splitViewTabActiveStates.push(favoritesWorkspace.splitViewTabActive.peek());
      expect(splitViewTabActiveStates).toEqual([false, false, true, false]);
    });
  });

  describe("openSplitViewTab", () => {
    test.each([false, true])("opens the given search as the active tab, whether or not one was open (%s)", wasOpen => {
      const { favoritesWorkspace } = setup(createStoredWorkspace(["apple"]));

      if (wasOpen) {
        favoritesWorkspace.toggleSplitViewTab();
      }
      favoritesWorkspace.openSplitViewTab({ ...DEFAULT_FAVORITES_SEARCH_OPTIONS, query: "banana" });
      expect([readQueries(favoritesWorkspace), favoritesWorkspace.activeFavoritesSearch.peek().query.peek()]).toEqual([["apple"], "banana"]);
    });

    test("opens the split view tab in the given view", () => {
      const { favoritesWorkspace } = setup(createStoredWorkspace(["apple"]));
      const favoritesTabView = { ...DEFAULT_FAVORITES_TAB_VIEW, groupedTagCategory: "copyright" as const };

      favoritesWorkspace.openSplitViewTab(DEFAULT_FAVORITES_SEARCH_OPTIONS, favoritesTabView);
      expect(favoritesWorkspace.splitViewFavoritesTab.peek()?.view.value).toEqual(favoritesTabView);
    });
  });

  describe("openInSplitViewTab", () => {
    test("opens a copy of a tab's search in the split view tab, keeping the tab", () => {
      const { favoritesWorkspace } = setup(createStoredWorkspace(["apple", "banana"]));

      favoritesWorkspace.openInSplitViewTab(favoritesWorkspace.tabManager.tabs.peek()[1].id);
      expect([readQueries(favoritesWorkspace), favoritesWorkspace.splitViewFavoritesTab.peek()?.search.query.peek()])
        .toEqual([["apple", "banana"], "banana"]);
    });

    test("copies the tab's view into the split view tab", () => {
      const { favoritesWorkspace } = setup(createStoredWorkspace(["apple"]));
      const appleFavoritesTab = favoritesWorkspace.tabManager.tabs.peek()[0].value;

      appleFavoritesTab.groupedTagCategory.value = "metadata";
      favoritesWorkspace.openInSplitViewTab(favoritesWorkspace.tabManager.tabs.peek()[0].id);
      expect(favoritesWorkspace.splitViewFavoritesTab.peek()?.view.value).toEqual(appleFavoritesTab.view.value);
    });
  });

  test("saves the split view tab's view and restores it", () => {
    const { favoritesWorkspace, localKeyedValues } = setup(createStoredWorkspace(["apple"]));
    const favoritesTabView = { ...DEFAULT_FAVORITES_TAB_VIEW, groupedTagCategory: "artist" as const };

    favoritesWorkspace.openSplitViewTab(DEFAULT_FAVORITES_SEARCH_OPTIONS, favoritesTabView);
    expect(createWorkspace(localKeyedValues).splitViewFavoritesTab.peek()?.view.value).toEqual(favoritesTabView);
  });

  test("saves the split view tab and restores it unfocused", () => {
    const { favoritesWorkspace, localKeyedValues } = setup(createStoredWorkspace(["apple"]));

    favoritesWorkspace.openSplitViewTab({ ...DEFAULT_FAVORITES_SEARCH_OPTIONS, query: "banana" });
    const reopenedFavoritesWorkspace = createWorkspace(localKeyedValues);

    expect([
      reopenedFavoritesWorkspace.splitViewFavoritesTab.peek()?.search.query.peek(),
      reopenedFavoritesWorkspace.activeFavoritesSearch.peek().query.peek()
    ]).toEqual(["banana", "apple"]);
  });

  describe("locate", () => {
    test("returns the active tab's tile for the item", () => {
      const favoritesWorkspace = createWorkspaceWithFavorites(1);
      const { tile } = attachTile(favoritesWorkspace);

      expect(favoritesWorkspace.locate(favoritesWorkspace.activeFavoritesSearch.peek().matchedFavorites.peek()[0])).toBe(tile);
    });
  });

  describe("reveal", () => {
    test("centers the item's tile at its index in the results", () => {
      const favoritesWorkspace = createWorkspaceWithFavorites(3);
      const favoritesSearch = favoritesWorkspace.activeFavoritesSearch.peek();
      const { scrollToIndex } = attachTile(favoritesWorkspace);

      favoritesWorkspace.reveal(favoritesSearch.matchedFavorites.peek()[2]);
      expect(scrollToIndex.mock.calls).toEqual([[2, "center"]]);
    });

    test("returns the item's tile", () => {
      const favoritesWorkspace = createWorkspaceWithFavorites(1);
      const { tile } = attachTile(favoritesWorkspace);

      expect(favoritesWorkspace.reveal(favoritesWorkspace.activeFavoritesSearch.peek().matchedFavorites.peek()[0])).toBe(tile);
    });
  });

  describe("dispose", () => {
    test("stops saving the tabs", () => {
      const { favoritesWorkspace, localKeyedValues } = setup(createStoredWorkspace(["apple"]));

      favoritesWorkspace.dispose();
      favoritesWorkspace.openBlankTab();
      expect(readQueries(createWorkspace(localKeyedValues))).toEqual(["apple"]);
    });

    test("stops starting the tab that gets activated", () => {
      const { favoritesWorkspace } = setup(createStoredWorkspace(["apple", "banana"]));
      const bananaTab = favoritesWorkspace.tabManager.tabs.value[1];

      favoritesWorkspace.dispose();
      favoritesWorkspace.tabManager.activate(bananaTab.id);
      expect(bananaTab.value.search.start).not.toHaveBeenCalled();
    });
  });
});
