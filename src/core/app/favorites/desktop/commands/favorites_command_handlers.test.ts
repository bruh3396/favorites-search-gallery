import { ALL_RATINGS_MASK, toRatingMask } from "@/core/domain/post/rating_mask";
import { FavoritesCommandHandlersConfiguration, createFavoritesCommandHandlers } from "@/core/app/favorites/desktop/commands/favorites_command_handlers";
import { Mock, describe, expect, test, vi } from "vitest";
import { SharedPreferences, createSharedPreferences } from "@/core/app/shared/storage/shared_preferences";
import { Signal, computed } from "@/core/utils/reactive/signal";
import { CommandHandlers } from "@/core/ui/key_bindings/command_handlers";
import { FAVORITES_APP_STORAGE_SCHEMA } from "@/core/app/favorites/desktop/favorites_app_storage_schema";
import { Favorite } from "@/core/features/favorites/favorite";
import { FavoritesCollection } from "@/core/features/favorites/collection/favorites_collection";
import { FavoritesCommand } from "@/core/app/favorites/desktop/commands/favorites_command";
import { FavoritesPreferences } from "@/core/app/favorites/desktop/favorites_preferences";
import { FavoritesSearch } from "@/core/features/favorites/search/favorites_search";
import { FavoritesSearchIndex } from "@/core/features/favorites/search/favorites_search_index";
import { FavoritesWorkspace } from "@/core/app/favorites/workspace/favorites_workspace";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { StoredValue } from "@/core/utils/storage/stored_value";
import { StringInterner } from "@/core/utils/string/string_interner";
import { VirtualGridPager } from "@/core/ui/virtual_grid/virtual_grid_pager";
import { buildFavoritesWorkspace } from "@/core/app/favorites/testing/favorites_workspace_builder";
import { createFocusedFavoritesGridPreferences } from "@/core/app/favorites/desktop/side_panels/settings/focused_favorites_grid_preferences";
import { createPost } from "@/testing/post";
import { createStoredTree } from "@/core/utils/storage/stored_tree";
import { createVirtualGridControls } from "@/core/ui/virtual_grid/testing/virtual_grid_controls";
import { toPostStatusMask } from "@/core/domain/post/post_status_mask";

interface Setup {
  handlers: CommandHandlers<FavoritesCommand>;
  favoritesWorkspace: FavoritesWorkspace;
  favoritesPreferences: FavoritesPreferences;
  sharedPreferences: SharedPreferences;
  favoritesTabStripVisible: StoredValue<boolean>;
  favoritesSearchOptionsVisible: StoredValue<boolean>;
  zenEnabled: Signal<boolean>;
  openLightbox: Mock<(favoritesSearch: FavoritesSearch, favorite: Favorite) => boolean>;
  activeSearch: () => FavoritesSearch;
  activeTabIndex: () => number;
}

function setup({ postCount = 0, userOwnsFavorites = true, cycleStep = 1 as FavoritesCommandHandlersConfiguration["cycleStep"] } = {}): Setup {
  const localKeyedValues = new MemoryLocalKeyedValues();
  const favoritesPreferences = createStoredTree(FAVORITES_APP_STORAGE_SCHEMA.preferences, localKeyedValues, ["favorites"]).favorites;
  const sharedPreferences = createSharedPreferences(localKeyedValues, "light", { setColorScheme: vi.fn() });
  const { favoritesTabStripVisible, favoritesSearchOptionsVisible } = createStoredTree(
    FAVORITES_APP_STORAGE_SCHEMA.state,
    localKeyedValues,
    ["favoritesTabStripVisible", "favoritesSearchOptionsVisible"]
  );
  const favoritesSearchIndex = new FavoritesSearchIndex(new StringInterner());
  const posts = Array.from({ length: postCount }, (_, index) => createPost({ id: String(index + 1) }));

  favoritesSearchIndex.rebuild(new FavoritesCollection(new StringInterner()).append(posts));
  const favoritesWorkspace = buildFavoritesWorkspace({ favoritesSearchIndex, storedValueStorage: localKeyedValues, pageSize: 2 });
  const zenEnabled = new Signal(false);
  const openLightbox = vi.fn<(favoritesSearch: FavoritesSearch, favorite: Favorite) => boolean>(() => true);
  const handlers = createFavoritesCommandHandlers({ userOwnsFavorites, cycleStep }, {
    favoritesWorkspace, favoritesPreferences, sharedPreferences, favoritesTabStripVisible, favoritesSearchOptionsVisible, zenEnabled, openLightbox,
    focusedFavoritesGridPreferences: createFocusedFavoritesGridPreferences({ favoritesWorkspace, favoritesPreferences })
  });
  const activeSearch = (): FavoritesSearch => favoritesWorkspace.activeFavoritesSearch.peek();
  const activeTabIndex = (): number => favoritesWorkspace.tabManager.tabs.peek().findIndex(tab => tab.id === favoritesWorkspace.activeTabId.peek());
  return {
    handlers,
    favoritesWorkspace,
    favoritesPreferences,
    sharedPreferences,
    favoritesTabStripVisible,
    favoritesSearchOptionsVisible,
    zenEnabled,
    openLightbox,
    activeSearch,
    activeTabIndex
  };
}

function attachGrid(favoritesWorkspace: FavoritesWorkspace): { firstVisibleIndex: Signal<number>; virtualGridPager: VirtualGridPager } {
  const { virtualGridHandle, virtualGridPager } = favoritesWorkspace.activeFavoritesTab.peek();
  const firstVisibleIndex = new Signal(0);

  virtualGridHandle.attach(createVirtualGridControls({
    firstVisibleIndex,
    firstIndexBelowTop: computed(() => firstVisibleIndex.value + 1),
    scrollToIndex: (index): void => {
      firstVisibleIndex.value = index;
    }
  }));
  return { firstVisibleIndex, virtualGridPager };
}

describe("createFavoritesCommandHandlers", () => {
  test("toggles Zen, and exits it staying out", () => {
    const { handlers, zenEnabled } = setup();

    handlers.toggleZen();
    const wasEntered = zenEnabled.value;

    handlers.exitZen();
    handlers.exitZen();
    expect([wasEntered, zenEnabled.value]).toEqual([true, false]);
  });

  test("asks the active tab to focus its search bar", () => {
    const { handlers, favoritesWorkspace } = setup();
    const onFocusSearch = vi.fn();

    favoritesWorkspace.tabManager.tabs.peek().find(tab => tab.id === favoritesWorkspace.activeTabId.peek())!.value.focusSearch.on(onFocusSearch);
    handlers.focusSearch();
    expect(onFocusSearch).toHaveBeenCalledOnce();
  });

  test("cycles thumbnail quality through high, low and medium", () => {
    const { handlers, favoritesPreferences } = setup();
    const { thumbnailQuality } = favoritesPreferences.grid;

    thumbnailQuality.set("high");
    const thumbnailQualities = [thumbnailQuality.peek()];

    for (let step = 0; step < 3; step += 1) {
      handlers.cycleThumbnailQuality();
      thumbnailQualities.push(thumbnailQuality.peek());
    }
    expect(thumbnailQualities).toEqual(["high", "low", "medium", "high"]);
  });

  test("cycles tile hearts through off, hover and always", () => {
    const { handlers, favoritesPreferences } = setup();
    const { tileHeartVisibility } = favoritesPreferences.grid;

    tileHeartVisibility.set("off");
    const tileHeartVisibilities = [tileHeartVisibility.peek()];

    for (let step = 0; step < 3; step += 1) {
      handlers.cycleTileHeartVisibility();
      tileHeartVisibilities.push(tileHeartVisibility.peek());
    }
    expect(tileHeartVisibilities).toEqual(["off", "hover", "always", "off"]);
  });

  test("cycles backward with a backward step, wrapping around", () => {
    const { handlers, favoritesPreferences } = setup({ cycleStep: -1 });
    const { thumbnailQuality } = favoritesPreferences.grid;

    thumbnailQuality.set("high");
    const thumbnailQualities = [thumbnailQuality.peek()];

    for (let step = 0; step < 3; step += 1) {
      handlers.cycleThumbnailQuality();
      thumbnailQualities.push(thumbnailQuality.peek());
    }
    expect(thumbnailQualities).toEqual(["high", "medium", "low", "high"]);
  });

  test("toggles the search options, tab strip, header, glass and enhanced posts page", () => {
    const { handlers, favoritesPreferences, sharedPreferences, favoritesTabStripVisible, favoritesSearchOptionsVisible } = setup();
    const toggledValues = [
      favoritesSearchOptionsVisible,
      favoritesTabStripVisible,
      favoritesPreferences.nativeHeaderVisible,
      sharedPreferences.glassEnabled,
      sharedPreferences.postListEnabled
    ];
    const initialValues = toggledValues.map(storedValue => storedValue.peek());

    handlers.toggleSearchOptions();
    handlers.toggleTabs();
    handlers.toggleHeader();
    handlers.toggleGlass();
    handlers.toggleEnhancedPostsPage();
    expect(toggledValues.map(storedValue => storedValue.peek())).toEqual(initialValues.map(value => !value));
  });

  test("shuffles and inverts the active search", () => {
    const { handlers, activeSearch } = setup();

    handlers.shuffle();
    handlers.toggleInvert();
    const { isShuffled, isInverted } = activeSearch().options.peek();

    expect([isShuffled, isInverted]).toEqual([true, true]);
  });

  test("cycles the active tab's view from posts through each groupable category, wrapping around", () => {
    const { handlers, favoritesWorkspace } = setup();
    const views = Array.from({ length: 5 }, () => {
      handlers.cycleView();
      return favoritesWorkspace.activeFavoritesTab.peek().groupedTagCategory.peek();
    });

    expect(views).toEqual(["artist", "character", "copyright", "metadata", undefined]);
  });

  test("cycles the view backward with a backward step", () => {
    const { handlers, favoritesWorkspace } = setup({ cycleStep: -1 });

    handlers.cycleView();
    expect(favoritesWorkspace.activeFavoritesTab.peek().groupedTagCategory.peek()).toBe("metadata");
  });

  test("cycles the sort, wrapping around, and flips its direction", () => {
    const { handlers, activeSearch } = setup();
    const sortKeys = Array.from({ length: 8 }, () => {
      handlers.cycleSort();
      return activeSearch().options.peek().sortKey;
    });

    handlers.toggleSortAscending();
    expect(sortKeys.at(-1)).toBe("favorited");
    expect(new Set(sortKeys).size).toBe(8);
    expect(activeSearch().options.peek().isSortAscending).toBe(true);
  });

  test("cycles ratings through all, then each one alone", () => {
    const { handlers, activeSearch } = setup();
    const ratings = Array.from({ length: 4 }, () => {
      handlers.cycleRating();
      return activeSearch().options.peek().allowedRatings;
    });

    expect(ratings.slice(0, 3)).toEqual([toRatingMask("explicit"), toRatingMask("questionable"), toRatingMask("safe")]);
    expect(activeSearch().changedSearchOptionCount.peek()).toBe(0);
  });

  test("restarts the rating cycle at all from ratings outside it", () => {
    const { handlers, activeSearch } = setup();

    activeSearch().updateOptions({ allowedRatings: toRatingMask("explicit") | toRatingMask("safe") });
    handlers.cycleRating();
    expect(activeSearch().options.peek().allowedRatings).toBe(ALL_RATINGS_MASK);
  });

  test("cycles statuses through all, available, then removed", () => {
    const { handlers, activeSearch } = setup();

    handlers.cycleStatus();
    const available = activeSearch().options.peek().allowedStatuses;

    handlers.cycleStatus();
    expect([available, activeSearch().options.peek().allowedStatuses]).toEqual([
      toPostStatusMask("active") | toPostStatusMask("deleted"),
      toPostStatusMask("purged")
    ]);
  });

  test("toggles the blacklist only on the user's own favorites", () => {
    const ownSetup = setup();
    const othersSetup = setup({ userOwnsFavorites: false });

    ownSetup.handlers.toggleBlacklist();
    othersSetup.handlers.toggleBlacklist();
    expect([ownSetup.activeSearch().options.peek().isBlacklistEnabled, othersSetup.activeSearch().options.peek().isBlacklistEnabled])
      .toEqual([true, false]);
  });

  test("steps the active tab's grid through pages, staying in bounds", () => {
    const { handlers, favoritesWorkspace, activeSearch } = setup({ postCount: 5 });
    const { virtualGridPager } = attachGrid(favoritesWorkspace);
    const pageNumbers: number[] = [];
    const record = (): void => {
      pageNumbers.push(virtualGridPager.pageNumber.peek());
    };

    activeSearch().start();
    handlers.goToPreviousPage();
    record();
    handlers.goToNextPage();
    record();
    handlers.goToNextPage();
    record();
    handlers.goToNextPage();
    record();
    expect(pageNumbers).toEqual([1, 2, 3, 3]);
  });

  test("toggles the split view tab", () => {
    const { handlers, favoritesWorkspace } = setup();
    const openStates: boolean[] = [];

    handlers.toggleSplitViewTab();
    openStates.push(favoritesWorkspace.splitViewFavoritesTab.peek() !== null);
    handlers.toggleSplitViewTab();
    openStates.push(favoritesWorkspace.splitViewFavoritesTab.peek() !== null);
    expect(openStates).toEqual([true, false]);
  });

  test("opens, steps between and closes tabs", () => {
    const { handlers, favoritesWorkspace, activeTabIndex } = setup();
    const indexes: number[] = [];

    handlers.openNewTab();
    handlers.openNewTab();
    indexes.push(activeTabIndex());
    handlers.goToNextTab();
    indexes.push(activeTabIndex());
    handlers.goToPreviousTab();
    indexes.push(activeTabIndex());
    handlers.closeTab();
    expect([indexes, favoritesWorkspace.tabManager.tabs.peek().length]).toEqual([[2, 0, 2], 2]);
  });

  test("steps tile size by one column, within the setting's limits", () => {
    const { handlers, favoritesPreferences } = setup();
    const { columnCount } = favoritesPreferences.grid;

    columnCount.set(1);
    handlers.increaseTileSize();
    const fewestColumns = columnCount.peek();

    handlers.decreaseTileSize();
    expect([fewestColumns, columnCount.peek()]).toEqual([1, 2]);
  });

  test("cycles the layout through the settings' layouts", () => {
    const { handlers, favoritesPreferences } = setup();

    favoritesPreferences.grid.layout.set("column");
    const layouts = Array.from({ length: 4 }, () => {
      handlers.cycleLayout();
      return favoritesPreferences.grid.layout.peek();
    });

    expect(layouts).toEqual(["row", "square", "flow", "column"]);
  });

  test("sizes and lays out only the split view's grid while it is focused", () => {
    const { handlers, favoritesWorkspace, favoritesPreferences } = setup();
    const { grid, splitViewGrid } = favoritesPreferences;
    const readMainGrid = (): [number, string] => [grid.columnCount.peek(), grid.layout.peek()];

    splitViewGrid.columnCount.set(2);
    splitViewGrid.layout.set("column");
    const initialMainGrid = readMainGrid();

    favoritesWorkspace.toggleSplitViewTab();
    handlers.decreaseTileSize();
    handlers.cycleLayout();
    expect([splitViewGrid.columnCount.peek(), splitViewGrid.layout.peek(), ...readMainGrid()])
      .toEqual([3, "row", ...initialMainGrid]);
  });

  test("toggles the settings side panel", () => {
    const { handlers, favoritesPreferences } = setup();

    handlers.toggleSettings();
    const opened = favoritesPreferences.activeSidePanel.peek();

    handlers.toggleSettings();
    expect([opened, favoritesPreferences.activeSidePanel.peek()]).toEqual(["settings", null]);
  });

  test("toggles the keyboard shortcuts side panel, switching from another side panel", () => {
    const { handlers, favoritesPreferences } = setup();

    handlers.toggleSettings();
    handlers.toggleKeyboardShortcuts();
    const opened = favoritesPreferences.activeSidePanel.peek();

    handlers.toggleKeyboardShortcuts();
    expect([opened, favoritesPreferences.activeSidePanel.peek()]).toEqual(["keyBindings", null]);
  });

  test("toggles the snippets side panel", () => {
    const { handlers, favoritesPreferences } = setup();

    handlers.toggleSnippets();
    const opened = favoritesPreferences.activeSidePanel.peek();

    handlers.toggleSnippets();
    expect([opened, favoritesPreferences.activeSidePanel.peek()]).toEqual(["snippets", null]);
  });

  test("toggles the expand search side panel", () => {
    const { handlers, favoritesPreferences } = setup();

    handlers.toggleQueryExpansion();
    const opened = favoritesPreferences.activeSidePanel.peek();

    handlers.toggleQueryExpansion();
    expect([opened, favoritesPreferences.activeSidePanel.peek()]).toEqual(["queryExpansion", null]);
  });

  test("toggles the bulk download side panel", () => {
    const { handlers, favoritesPreferences } = setup();

    handlers.toggleBulkDownload();
    const opened = favoritesPreferences.activeSidePanel.peek();

    handlers.toggleBulkDownload();
    expect([opened, favoritesPreferences.activeSidePanel.peek()]).toEqual(["bulkDownload", null]);
  });

  test("cycles the theme, the color scheme and the gallery mode", () => {
    const { handlers, sharedPreferences, favoritesPreferences } = setup();

    sharedPreferences.theme.set("native");
    favoritesPreferences.lightbox.mode.set("full");
    handlers.cycleTheme();
    handlers.toggleColorScheme();
    handlers.cycleGalleryMode();
    expect([sharedPreferences.theme.peek(), sharedPreferences.colorScheme.peek(), favoritesPreferences.lightbox.mode.peek()])
      .toEqual(["cherry", "dark", "off"]);
  });

  test("opens the gallery on the grid's top favorite, and does nothing without results", () => {
    const emptySetup = setup();
    const filledSetup = setup({ postCount: 3 });
    const { firstVisibleIndex } = attachGrid(filledSetup.favoritesWorkspace);

    emptySetup.handlers.openGallery();
    filledSetup.activeSearch().start();
    firstVisibleIndex.value = 2;
    filledSetup.handlers.openGallery();
    expect(emptySetup.openLightbox).not.toHaveBeenCalled();
    expect(filledSetup.openLightbox.mock.calls).toEqual([[filledSetup.activeSearch(), filledSetup.activeSearch().matchedFavorites.peek()[2]]]);
  });
});
