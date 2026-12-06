import { ALL_RATINGS_MASK, toRatingMask } from "@/core/domain/post/rating_mask";
import { DEFAULT_FAVORITES_WORKSPACE_SNAPSHOT, FAVORITES_WORKSPACE_SNAPSHOT_CODEC } from "@/core/features/favorites/workspace/favorites_workspace_snapshot";
import { FavoritesCommandHandlersConfiguration, createFavoritesCommandHandlers } from "@/core/app/favorites/commands/favorites_command_handlers";
import { Mock, describe, expect, test, vi } from "vitest";
import { SharedPreferences, createSharedPreferences } from "@/core/app/storage/shared_preferences";
import { APP_STORAGE_SCHEMA } from "@/core/app/storage/app_storage_schema";
import { AppPreferences } from "@/core/app/storage/app_preferences";
import { CommandHandlers } from "@/core/ui/key_bindings/command_handlers";
import { Favorite } from "@/core/features/favorites/favorite";
import { FavoritesBlacklist } from "@/core/features/favorites/search/favorites_blacklist";
import { FavoritesCollection } from "@/core/features/favorites/collection/favorites_collection";
import { FavoritesCommand } from "@/core/app/favorites/commands/favorites_command";
import { FavoritesSearchIndex } from "@/core/features/favorites/search/favorites_search_index";
import { FavoritesSession } from "@/core/features/favorites/session/favorites_session";
import { FavoritesWorkspace } from "@/core/features/favorites/workspace/favorites_workspace";
import { KeyedStoredValue } from "@/core/utils/storage/keyed_stored_value";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { MemoryRandomSource } from "@/adapters/memory/ports/random_source/memory_random_source";
import { Signal } from "@/core/utils/reactive/signal";
import { StoredValue } from "@/core/utils/storage/stored_value";
import { StringInterner } from "@/core/utils/string/string_interner";
import { createPost } from "@/testing/post";
import { createStoredTree } from "@/core/utils/storage/stored_tree";
import { toPostStatusMask } from "@/core/domain/post/post_status_mask";

interface Setup {
  handlers: CommandHandlers<FavoritesCommand>;
  favoritesWorkspace: FavoritesWorkspace;
  favoritesPreferences: AppPreferences["favorites"];
  sharedPreferences: SharedPreferences;
  favoritesTabStripVisible: StoredValue<boolean>;
  favoritesSearchOptionsVisible: StoredValue<boolean>;
  zenEnabled: Signal<boolean>;
  openLightbox: Mock<(favoritesSession: FavoritesSession, favorite: Favorite) => boolean>;
  activeSession: () => FavoritesSession;
  activeTabIndex: () => number;
}

function setup({ postCount = 0, userOwnsFavorites = true, cycleStep = 1 as FavoritesCommandHandlersConfiguration["cycleStep"] } = {}): Setup {
  const localKeyedValues = new MemoryLocalKeyedValues();
  const favoritesPreferences = createStoredTree(APP_STORAGE_SCHEMA.preferences, localKeyedValues, ["favorites"]).favorites;
  const sharedPreferences = createSharedPreferences(localKeyedValues, "light", { setColorScheme: vi.fn() });
  const { favoritesTabStripVisible, favoritesSearchOptionsVisible } = createStoredTree(
    APP_STORAGE_SCHEMA.state,
    localKeyedValues,
    ["favoritesTabStripVisible", "favoritesSearchOptionsVisible"]
  );
  const favoritesSearchIndex = new FavoritesSearchIndex(new StringInterner());
  const posts = Array.from({ length: postCount }, (_, index) => createPost({ id: String(index + 1) }));

  favoritesPreferences.pagination.pageSize.set(2);
  favoritesSearchIndex.rebuild(new FavoritesCollection(new StringInterner()).append(posts));
  const favoritesWorkspace = new FavoritesWorkspace({
    favoritesWorkspaceSnapshot: new KeyedStoredValue(
      { key: "workspace", defaultValue: DEFAULT_FAVORITES_WORKSPACE_SNAPSHOT },
      { storedValueStorage: localKeyedValues, codec: FAVORITES_WORKSPACE_SNAPSHOT_CODEC }
    ),
    createSession: (favoritesSearchOptions): FavoritesSession => new FavoritesSession({ favoritesSearchOptions }, {
      favoritesSearchIndex,
      favoritesBlacklist: new FavoritesBlacklist({ blacklistedTags: [], force: false }),
      favoritesPaginationPreferences: favoritesPreferences.pagination,
      randomSource: new MemoryRandomSource()
    }),
    randomSource: new MemoryRandomSource()
  });
  const zenEnabled = new Signal(false);
  const openLightbox = vi.fn<(favoritesSession: FavoritesSession, favorite: Favorite) => boolean>(() => true);
  const handlers = createFavoritesCommandHandlers({ userOwnsFavorites, cycleStep }, {
    favoritesWorkspace, favoritesPreferences, sharedPreferences, favoritesTabStripVisible, favoritesSearchOptionsVisible, zenEnabled, openLightbox
  });
  const activeSession = (): FavoritesSession => favoritesWorkspace.activeFavoritesSession.peek();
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
    activeSession,
    activeTabIndex
  };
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
    const thumbnailQualities = [thumbnailQuality.peek()];

    for (let step = 0; step < 3; step += 1) {
      handlers.cycleThumbnailQuality();
      thumbnailQualities.push(thumbnailQuality.peek());
    }
    expect(thumbnailQualities).toEqual(["high", "medium", "low", "high"]);
  });

  test("toggles the search options, tab strip, infinite scroll, header, glass and enhanced posts page", () => {
    const { handlers, favoritesPreferences, sharedPreferences, favoritesTabStripVisible, favoritesSearchOptionsVisible } = setup();
    const toggledValues = [
      favoritesSearchOptionsVisible,
      favoritesTabStripVisible,
      favoritesPreferences.pagination.infiniteScroll,
      favoritesPreferences.nativeHeaderVisible,
      sharedPreferences.glassEnabled,
      sharedPreferences.postListEnabled
    ];
    const initialValues = toggledValues.map(storedValue => storedValue.peek());

    handlers.toggleSearchOptions();
    handlers.toggleTabs();
    handlers.toggleInfiniteScroll();
    handlers.toggleHeader();
    handlers.toggleGlass();
    handlers.toggleEnhancedPostsPage();
    expect(toggledValues.map(storedValue => storedValue.peek())).toEqual(initialValues.map(value => !value));
  });

  test("shuffles and inverts the active search", () => {
    const { handlers, activeSession } = setup();

    handlers.shuffle();
    handlers.toggleInvert();
    const { isShuffled, isInverted } = activeSession().searchOptions.peek();

    expect([isShuffled, isInverted]).toEqual([true, true]);
  });

  test("cycles the sort, wrapping around, and flips its direction", () => {
    const { handlers, activeSession } = setup();
    const sortKeys = Array.from({ length: 8 }, () => {
      handlers.cycleSort();
      return activeSession().searchOptions.peek().sortKey;
    });

    handlers.toggleSortAscending();
    expect(sortKeys.at(-1)).toBe("favorited");
    expect(new Set(sortKeys).size).toBe(8);
    expect(activeSession().searchOptions.peek().isSortAscending).toBe(true);
  });

  test("cycles ratings through all, then each one alone", () => {
    const { handlers, activeSession } = setup();
    const ratings = Array.from({ length: 4 }, () => {
      handlers.cycleRating();
      return activeSession().searchOptions.peek().allowedRatings;
    });

    expect(ratings.slice(0, 3)).toEqual([toRatingMask("explicit"), toRatingMask("questionable"), toRatingMask("safe")]);
    expect(activeSession().changedSearchOptionCount.peek()).toBe(0);
  });

  test("restarts the rating cycle at all from ratings outside it", () => {
    const { handlers, activeSession } = setup();

    activeSession().updateSearchOptions({ allowedRatings: toRatingMask("explicit") | toRatingMask("safe") });
    handlers.cycleRating();
    expect(activeSession().searchOptions.peek().allowedRatings).toBe(ALL_RATINGS_MASK);
  });

  test("cycles statuses through all, available, then removed", () => {
    const { handlers, activeSession } = setup();

    handlers.cycleStatus();
    const available = activeSession().searchOptions.peek().allowedStatuses;

    handlers.cycleStatus();
    expect([available, activeSession().searchOptions.peek().allowedStatuses]).toEqual([
      toPostStatusMask("active") | toPostStatusMask("deleted"),
      toPostStatusMask("purged")
    ]);
  });

  test("toggles the blacklist only on the user's own favorites", () => {
    const ownSetup = setup();
    const othersSetup = setup({ userOwnsFavorites: false });

    ownSetup.handlers.toggleBlacklist();
    othersSetup.handlers.toggleBlacklist();
    expect([ownSetup.activeSession().searchOptions.peek().isBlacklistEnabled, othersSetup.activeSession().searchOptions.peek().isBlacklistEnabled])
      .toEqual([true, false]);
  });

  test("steps through pages, staying in bounds", () => {
    const { handlers, activeSession } = setup({ postCount: 5 });
    const pageNumbers: number[] = [];
    const record = (): void => {
      pageNumbers.push(activeSession().pageNumber.peek());
    };

    activeSession().start();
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

  test("steps page size by 25 and tile size by one column, within the settings' limits", () => {
    const { handlers, favoritesPreferences } = setup();
    const { pageSize } = favoritesPreferences.pagination;
    const { columnCount } = favoritesPreferences.grid;
    const pageSizes: number[] = [];

    pageSize.set(50);
    handlers.increasePageSize();
    pageSizes.push(pageSize.peek());
    pageSize.set(10);
    handlers.decreasePageSize();
    pageSizes.push(pageSize.peek());
    columnCount.set(1);
    handlers.increaseTileSize();
    const fewestColumns = columnCount.peek();

    handlers.decreaseTileSize();
    expect([pageSizes, fewestColumns, columnCount.peek()]).toEqual([[75, 1], 1, 2]);
  });

  test("cycles the layout through the settings' layouts", () => {
    const { handlers, favoritesPreferences } = setup();
    const layouts = Array.from({ length: 4 }, () => {
      handlers.cycleLayout();
      return favoritesPreferences.grid.layout.peek();
    });

    expect(layouts).toEqual(["row", "square", "flow", "column"]);
  });

  test("toggles the settings pane", () => {
    const { handlers, favoritesPreferences } = setup();

    handlers.toggleSettings();
    const opened = favoritesPreferences.activeTool.peek();

    handlers.toggleSettings();
    expect([opened, favoritesPreferences.activeTool.peek()]).toEqual(["settings", null]);
  });

  test("toggles the keyboard shortcuts pane, switching from another pane", () => {
    const { handlers, favoritesPreferences } = setup();

    handlers.toggleSettings();
    handlers.toggleKeyboardShortcuts();
    const opened = favoritesPreferences.activeTool.peek();

    handlers.toggleKeyboardShortcuts();
    expect([opened, favoritesPreferences.activeTool.peek()]).toEqual(["keyBindings", null]);
  });

  test("toggles the snippets pane", () => {
    const { handlers, favoritesPreferences } = setup();

    handlers.toggleSnippets();
    const opened = favoritesPreferences.activeTool.peek();

    handlers.toggleSnippets();
    expect([opened, favoritesPreferences.activeTool.peek()]).toEqual(["snippets", null]);
  });

  test("cycles the theme, the color scheme and the gallery mode", () => {
    const { handlers, sharedPreferences, favoritesPreferences } = setup();

    handlers.cycleTheme();
    handlers.toggleColorScheme();
    handlers.cycleGalleryMode();
    expect([sharedPreferences.theme.peek(), sharedPreferences.colorScheme.peek(), favoritesPreferences.lightbox.mode.peek()])
      .toEqual(["cherry", "dark", "off"]);
  });

  test("opens the gallery on the page's first favorite, and does nothing on an empty page", () => {
    const emptySetup = setup();
    const filledSetup = setup({ postCount: 3 });

    emptySetup.handlers.openGallery();
    filledSetup.activeSession().start();
    filledSetup.activeSession().goTo(2);
    filledSetup.handlers.openGallery();
    expect(emptySetup.openLightbox).not.toHaveBeenCalled();
    expect(filledSetup.openLightbox.mock.calls).toEqual([[filledSetup.activeSession(), filledSetup.activeSession().pageFavorites.peek()[0]]]);
    expect(filledSetup.activeSession().pageNumber.peek()).toBe(2);
  });
});
