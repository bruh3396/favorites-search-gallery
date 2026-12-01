import { ALL_POST_STATUSES_MASK, toPostStatusMask } from "@/core/domain/post/post_status_mask";
import { ALL_RATINGS_MASK, toRatingMask } from "@/core/domain/post/rating_mask";
import { COLOR_SCHEMES, ColorScheme } from "@/core/boundary/environment/color_scheme";
import { clamp, roundDownToMultiple, roundUpToMultiple } from "@/core/utils/number/number_utilities";
import { AppPreferences } from "@/core/app/storage/app_preferences";
import { CommandHandlers } from "@/core/ui/key_bindings/command_handlers";
import { FAVORITES_GRID_LAYOUTS } from "@/core/app/favorites/settings/favorites_grid_layouts";
import { FAVORITES_SETTING_RANGES } from "@/core/app/favorites/settings/favorites_setting_ranges";
import { FAVORITES_SORT_KEYS } from "@/core/features/favorites/search/favorites_sort_key";
import { Favorite } from "@/core/features/favorites/favorite";
import { FavoritesCommand } from "@/core/app/favorites/commands/favorites_command";
import { FavoritesSearchOptions } from "@/core/features/favorites/search/favorites_search_options";
import { FavoritesSession } from "@/core/features/favorites/session/favorites_session";
import { FavoritesSettingRange } from "@/core/app/favorites/settings/favorites_setting_range";
import { FavoritesTool } from "@/core/app/favorites/favorites_tool";
import { FavoritesWorkspace } from "@/core/app/favorites/workspace/favorites_workspace";
import { LIGHTBOX_MODES } from "@/core/features/lightbox/lightbox_mode";
import { SharedPreferences } from "@/core/app/storage/shared_preferences";
import { Signal } from "@/core/utils/reactive/signal";
import { StoredValue } from "@/core/utils/storage/stored_value";
import { THEMES } from "@/core/ui/theme/theme";
import { TILE_QUALITIES } from "@/core/ui/post_grid/tile/image_loading/tile_quality";

type CycleStep = 1 | -1;

export interface FavoritesCommandHandlersConfiguration {
  readonly userOwnsFavorites: boolean;
  readonly cycleStep: CycleStep;
}

export interface FavoritesCommandHandlersDependencies {
  favoritesWorkspace: Pick<FavoritesWorkspace, "activeTab" | "tabManager" | "openBlankTab" | "closeTabs">;
  favoritesPreferences: Pick<AppPreferences["favorites"], "grid" | "pagination" | "lightbox" | "nativeHeaderVisible" | "activeTool">;
  sharedPreferences: Pick<SharedPreferences, "theme" | "colorScheme" | "glassEnabled" | "postListEnabled">;
  favoritesTabStripVisible: StoredValue<boolean>;
  favoritesSearchOptionsVisible: StoredValue<boolean>;
  zenEnabled: Signal<boolean>;
  openLightbox: (favoritesSession: FavoritesSession, favorite: Favorite) => boolean;
}

const RATING_CYCLE: readonly number[] = [ALL_RATINGS_MASK, toRatingMask("explicit"), toRatingMask("questionable"), toRatingMask("safe")];
const STATUS_CYCLE: readonly number[] = [ALL_POST_STATUSES_MASK, toPostStatusMask("active") | toPostStatusMask("deleted"), toPostStatusMask("purged")];

export function createFavoritesCommandHandlers(
  configuration: FavoritesCommandHandlersConfiguration,
  dependencies: FavoritesCommandHandlersDependencies
): CommandHandlers<FavoritesCommand> {
  const {
    favoritesWorkspace, favoritesPreferences, sharedPreferences, favoritesTabStripVisible, favoritesSearchOptionsVisible, zenEnabled, openLightbox
  } = dependencies;
  const { tabManager } = favoritesWorkspace;
  const { grid: favoritesGridPreferences, pagination: favoritesPaginationPreferences } = favoritesPreferences;
  const activeFavoritesSession = (): FavoritesSession => favoritesWorkspace.activeTab.peek().session;
  const favoritesSearchOptions = (): FavoritesSearchOptions => activeFavoritesSession().searchOptions.peek();
  const activeTabIndex = (): number => tabManager.tabs.peek().findIndex(tab => tab.id === tabManager.activeTabId.peek());
  const activateTabAt = (offset: number): void => {
    const tabs = tabManager.tabs.peek();

    tabManager.activate(tabs[(activeTabIndex() + offset + tabs.length) % tabs.length].id);
  };
  const findCycled = <T>(cycle: readonly T[], current: T): T => findStepped(cycle, current, configuration.cycleStep);
  const goToPage = (pageNumber: number): void => activeFavoritesSession().goTo(pageNumber);
  const toggleTool = (favoritesTool: FavoritesTool): void => {
    favoritesPreferences.activeTool.set(favoritesPreferences.activeTool.peek() === favoritesTool ? null : favoritesTool);
  };
  return {
    focusSearch: () => favoritesWorkspace.activeTab.peek().focusSearch.emit(),
    toggleSearchOptions: () => toggle(favoritesSearchOptionsVisible),
    cycleSort: () => activeFavoritesSession().updateSearchOptions({ sortKey: findCycled(FAVORITES_SORT_KEYS, favoritesSearchOptions().sortKey) }),
    toggleSortAscending: () => activeFavoritesSession().updateSearchOptions({ isSortAscending: !favoritesSearchOptions().isSortAscending }),
    shuffle: () => activeFavoritesSession().shuffle(),
    cycleRating: () => activeFavoritesSession().updateSearchOptions({ allowedRatings: findCycled(RATING_CYCLE, favoritesSearchOptions().allowedRatings) }),
    toggleBlacklist: (): void => {
      if (configuration.userOwnsFavorites) {
        activeFavoritesSession().toggleBlacklist();
      }
    },
    toggleInvert: () => activeFavoritesSession().invert(),
    cycleStatus: () => activeFavoritesSession().updateSearchOptions({ allowedStatuses: findCycled(STATUS_CYCLE, favoritesSearchOptions().allowedStatuses) }),
    goToNextPage: () => goToPage(activeFavoritesSession().pageNumber.peek() + 1),
    goToPreviousPage: () => goToPage(activeFavoritesSession().pageNumber.peek() - 1),
    openNewTab: () => favoritesWorkspace.openBlankTab(),
    closeTab: () => favoritesWorkspace.closeTabs([tabManager.tabs.peek()[Math.max(activeTabIndex(), 0)].id]),
    goToNextTab: () => activateTabAt(1),
    goToPreviousTab: () => activateTabAt(-1),
    toggleTabs: () => toggle(favoritesTabStripVisible),
    toggleInfiniteScroll: () => toggle(favoritesPaginationPreferences.infiniteScroll),
    increasePageSize: () => stepUp(favoritesPaginationPreferences.pageSize, FAVORITES_SETTING_RANGES.pageSize),
    decreasePageSize: () => stepDown(favoritesPaginationPreferences.pageSize, FAVORITES_SETTING_RANGES.pageSize),
    increaseTileSize: () => stepDown(favoritesGridPreferences.columnCount, FAVORITES_SETTING_RANGES.columnCount),
    decreaseTileSize: () => stepUp(favoritesGridPreferences.columnCount, FAVORITES_SETTING_RANGES.columnCount),
    cycleLayout: () => favoritesGridPreferences.layout.set(findCycled(FAVORITES_GRID_LAYOUTS, favoritesGridPreferences.layout.peek())),
    cycleTileQuality: () => favoritesGridPreferences.tileQuality.set(findCycled(TILE_QUALITIES, favoritesGridPreferences.tileQuality.peek())),
    toggleZen: (): void => {
      zenEnabled.value = !zenEnabled.peek();
    },
    exitZen: (): void => {
      zenEnabled.value = false;
    },
    toggleSettings: () => toggleTool("settings"),
    toggleKeyboardShortcuts: () => toggleTool("keyBindings"),
    cycleTheme: () => sharedPreferences.theme.set(findCycled(THEMES, sharedPreferences.theme.peek())),
    toggleColorScheme: () => sharedPreferences.colorScheme.set(findCycled<ColorScheme>(COLOR_SCHEMES, sharedPreferences.colorScheme.peek())),
    toggleGlass: () => toggle(sharedPreferences.glassEnabled),
    toggleHeader: () => toggle(favoritesPreferences.nativeHeaderVisible),
    toggleEnhancedPostsPage: () => toggle(sharedPreferences.postListEnabled),
    openGallery: (): void => {
      const favoritesSession = activeFavoritesSession();
      const favorite = favoritesSession.pageFavorites.peek().at(0);

      if (favorite !== undefined) {
        openLightbox(favoritesSession, favorite);
      }
    },
    cycleGalleryMode: () => favoritesPreferences.lightbox.mode.set(findCycled(LIGHTBOX_MODES, favoritesPreferences.lightbox.mode.peek()))
  };
}

function toggle(storedValue: StoredValue<boolean>): void {
  storedValue.set(!storedValue.peek());
}

function findStepped<T>(cycle: readonly T[], current: T, cycleStep: CycleStep): T {
  const index = cycle.indexOf(current);
  return index === -1 ? cycle[0] : cycle[(index + cycleStep + cycle.length) % cycle.length];
}

function stepUp(storedValue: StoredValue<number>, { min, max, step }: FavoritesSettingRange): void {
  storedValue.set(clamp(roundUpToMultiple(storedValue.peek(), step), min, max));
}

function stepDown(storedValue: StoredValue<number>, { min, max, step }: FavoritesSettingRange): void {
  storedValue.set(clamp(roundDownToMultiple(storedValue.peek(), step), min, max));
}
