import { ALL_POST_STATUSES_MASK, PostStatusMask } from "@/core/domain/post/post_status_mask";
import { ALL_RATINGS_MASK, RatingMask } from "@/core/domain/post/rating_mask";
import { COLOR_SCHEMES, ColorScheme } from "@/core/boundary/environment/color_scheme";
import { clamp, roundDownToMultiple, roundUpToMultiple } from "@/core/utils/number/number_utilities";
import { CommandHandlers } from "@/core/ui/key_bindings/command_handlers";
import { FAVORITES_SETTING_RANGES } from "@/core/app/favorites/desktop/side_panels/settings/favorites_setting_ranges";
import { FAVORITES_SORT_KEYS } from "@/core/features/favorites/search/favorites_sort_key";
import { Favorite } from "@/core/features/favorites/favorite";
import { FavoritesCommand } from "@/core/app/favorites/desktop/commands/favorites_command";
import { FavoritesPreferences } from "@/core/app/favorites/desktop/favorites_preferences";
import { FavoritesSearch } from "@/core/features/favorites/search/favorites_search";
import { FavoritesSearchOptions } from "@/core/features/favorites/search/favorites_search_options";
import { FavoritesSidePanelId } from "@/core/app/favorites/desktop/side_panels/favorites_side_panel_id";
import { FavoritesWorkspace } from "@/core/app/favorites/workspace/favorites_workspace";
import { FocusedFavoritesGridPreferences } from "@/core/app/favorites/desktop/side_panels/settings/focused_favorites_grid_preferences";
import { GRID_LAYOUT_KINDS } from "@/core/ui/post_grid/grid_layout_kind";
import { GROUPABLE_TAG_CATEGORIES } from "@/core/app/favorites/workspace/groupable_tag_categories";
import { LIGHTBOX_MODES } from "@/core/features/lightbox/lightbox_mode";
import { POST_STATUS_FILTER_CHOICES } from "@/core/app/favorites/desktop/search_panel/search_options/post_status_filter_choices";
import { RATING_FILTER_CHOICES } from "@/core/app/favorites/desktop/search_panel/search_options/rating_filter_choices";
import { SettingPreference } from "@/core/ui/settings/setting_preference";
import { SharedPreferences } from "@/core/app/shared/storage/shared_preferences";
import { Signal } from "@/core/utils/reactive/signal";
import { SteppedRange } from "@/core/utils/number/stepped_range";
import { StoredValue } from "@/core/utils/storage/stored_value";
import { THEMES } from "@/core/ui/theme/theme";
import { THUMBNAIL_QUALITIES } from "@/core/features/thumbnails/thumbnail_quality";
import { TILE_HEART_VISIBILITIES } from "@/core/ui/post_grid/tile/tile_heart_visibility";
import { TagCategory } from "@/core/domain/tag/tag_category";

type CycleStep = 1 | -1;

export interface FavoritesCommandHandlersConfiguration {
  readonly userOwnsFavorites: boolean;
  readonly cycleStep: CycleStep;
}

export interface FavoritesCommandHandlersDependencies {
  favoritesWorkspace: Pick<
    FavoritesWorkspace,
    "activeFavoritesTab" | "activeFavoritesSearch" | "focusSearch" | "openBlankTab" | "closeActiveTab" | "activateRelativeTab" | "toggleSplitViewTab"
  >;
  favoritesPreferences: Pick<FavoritesPreferences, "grid" | "lightbox" | "nativeHeaderVisible" | "activeSidePanel">;
  focusedFavoritesGridPreferences: FocusedFavoritesGridPreferences;
  sharedPreferences: Pick<SharedPreferences, "theme" | "colorScheme" | "glassEnabled" | "postListEnabled">;
  favoritesTabStripVisible: StoredValue<boolean>;
  favoritesSearchOptionsVisible: StoredValue<boolean>;
  zenEnabled: Signal<boolean>;
  openLightbox: (favoritesSearch: FavoritesSearch, favorite: Favorite) => boolean;
}

const RATING_CYCLE: readonly RatingMask[] = [ALL_RATINGS_MASK, ...RATING_FILTER_CHOICES.map(({ value }) => value)];
const STATUS_CYCLE: readonly PostStatusMask[] = [ALL_POST_STATUSES_MASK, ...POST_STATUS_FILTER_CHOICES.map(({ value }) => value)];
const VIEW_CYCLE: readonly (TagCategory | undefined)[] = [undefined, ...GROUPABLE_TAG_CATEGORIES];

export function createFavoritesCommandHandlers(
  configuration: FavoritesCommandHandlersConfiguration,
  dependencies: FavoritesCommandHandlersDependencies
): CommandHandlers<FavoritesCommand> {
  const {
    favoritesWorkspace, favoritesPreferences, focusedFavoritesGridPreferences, sharedPreferences, favoritesTabStripVisible, favoritesSearchOptionsVisible,
    zenEnabled, openLightbox
  } = dependencies;
  const { grid: favoritesGridPreferences } = favoritesPreferences;
  const { layoutSettingPreference, columnCountSettingPreference } = focusedFavoritesGridPreferences;
  const activeFavoritesSearch = (): FavoritesSearch => favoritesWorkspace.activeFavoritesSearch.peek();
  const favoritesSearchOptions = (): FavoritesSearchOptions => activeFavoritesSearch().options.peek();
  const findCycled = <T>(cycle: readonly T[], current: T): T => findStepped(cycle, current, configuration.cycleStep);
  const goToRelativePage = (offset: number): void => {
    const { virtualGridPager } = favoritesWorkspace.activeFavoritesTab.peek();

    virtualGridPager.goTo(virtualGridPager.pageNumber.peek() + offset);
  };
  const toggleSidePanel = (favoritesSidePanelId: FavoritesSidePanelId): void => {
    favoritesPreferences.activeSidePanel.set(favoritesPreferences.activeSidePanel.peek() === favoritesSidePanelId ? null : favoritesSidePanelId);
  };
  return {
    focusSearch: () => favoritesWorkspace.focusSearch(),
    toggleSearchOptions: () => toggle(favoritesSearchOptionsVisible),
    cycleView: (): void => {
      const { groupedTagCategory } = favoritesWorkspace.activeFavoritesTab.peek();

      groupedTagCategory.value = findCycled(VIEW_CYCLE, groupedTagCategory.peek());
    },
    cycleSort: () => activeFavoritesSearch().updateOptions({ sortKey: findCycled(FAVORITES_SORT_KEYS, favoritesSearchOptions().sortKey) }),
    toggleSortAscending: () => activeFavoritesSearch().updateOptions({ isSortAscending: !favoritesSearchOptions().isSortAscending }),
    shuffle: () => activeFavoritesSearch().shuffle(),
    cycleRating: () => activeFavoritesSearch().updateOptions({ allowedRatings: findCycled(RATING_CYCLE, favoritesSearchOptions().allowedRatings) }),
    toggleBlacklist: (): void => {
      if (configuration.userOwnsFavorites) {
        activeFavoritesSearch().toggleBlacklist();
      }
    },
    toggleInvert: () => activeFavoritesSearch().invert(),
    cycleStatus: () => activeFavoritesSearch().updateOptions({ allowedStatuses: findCycled(STATUS_CYCLE, favoritesSearchOptions().allowedStatuses) }),
    goToNextPage: () => goToRelativePage(1),
    goToPreviousPage: () => goToRelativePage(-1),
    openNewTab: () => favoritesWorkspace.openBlankTab(),
    closeTab: () => favoritesWorkspace.closeActiveTab(),
    goToNextTab: () => favoritesWorkspace.activateRelativeTab(1),
    goToPreviousTab: () => favoritesWorkspace.activateRelativeTab(-1),
    toggleTabs: () => toggle(favoritesTabStripVisible),
    toggleSplitViewTab: () => favoritesWorkspace.toggleSplitViewTab(),
    increaseTileSize: () => stepDown(columnCountSettingPreference, FAVORITES_SETTING_RANGES.columnCount),
    decreaseTileSize: () => stepUp(columnCountSettingPreference, FAVORITES_SETTING_RANGES.columnCount),
    cycleLayout: () => layoutSettingPreference.set(findCycled(GRID_LAYOUT_KINDS, layoutSettingPreference.peek())),
    cycleThumbnailQuality: (): void => {
      favoritesGridPreferences.thumbnailQuality.set(findCycled(THUMBNAIL_QUALITIES, favoritesGridPreferences.thumbnailQuality.peek()));
    },
    cycleTileHeartVisibility: (): void => {
      favoritesGridPreferences.tileHeartVisibility.set(findCycled(TILE_HEART_VISIBILITIES, favoritesGridPreferences.tileHeartVisibility.peek()));
    },
    toggleZen: (): void => {
      zenEnabled.value = !zenEnabled.peek();
    },
    exitZen: (): void => {
      zenEnabled.value = false;
    },
    toggleSettings: () => toggleSidePanel("settings"),
    toggleSnippets: () => toggleSidePanel("snippets"),
    toggleQueryExpansion: () => toggleSidePanel("queryExpansion"),
    toggleBulkDownload: () => toggleSidePanel("bulkDownload"),
    toggleKeyboardShortcuts: () => toggleSidePanel("keyBindings"),
    cycleTheme: () => sharedPreferences.theme.set(findCycled(THEMES, sharedPreferences.theme.peek())),
    toggleColorScheme: () => sharedPreferences.colorScheme.set(findCycled<ColorScheme>(COLOR_SCHEMES, sharedPreferences.colorScheme.peek())),
    toggleGlass: () => toggle(sharedPreferences.glassEnabled),
    toggleHeader: () => toggle(favoritesPreferences.nativeHeaderVisible),
    toggleEnhancedPostsPage: () => toggle(sharedPreferences.postListEnabled),
    openGallery: (): void => {
      const { search: favoritesSearch, virtualGridHandle } = favoritesWorkspace.activeFavoritesTab.peek();
      const favorite = favoritesSearch.matchedFavorites.peek().at(virtualGridHandle.firstVisibleIndex.peek());

      if (favorite !== undefined) {
        openLightbox(favoritesSearch, favorite);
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

function stepUp(settingPreference: SettingPreference<number>, { min, max, step }: SteppedRange): void {
  settingPreference.set(clamp(roundUpToMultiple(settingPreference.peek(), step), min, max));
}

function stepDown(settingPreference: SettingPreference<number>, { min, max, step }: SteppedRange): void {
  settingPreference.set(clamp(roundDownToMultiple(settingPreference.peek(), step), min, max));
}
