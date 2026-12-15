import { BULK_DOWNLOAD_FILENAME_CATEGORIES, BulkDownloadFilenameCategory } from "@/core/features/bulk_download/filename/bulk_download_filename_category";
import { BULK_DOWNLOAD_ZIP_CAPACITIES, BulkDownloadZipCapacity } from "@/core/features/bulk_download/zip/bulk_download_zip_capacity";
import { DEFAULT_FAVORITES_WORKSPACE_SNAPSHOT, FAVORITES_WORKSPACE_SNAPSHOT_CODEC } from "@/core/app/favorites/workspace/favorites_workspace_snapshot";
import { DEFAULT_THEME, THEMES, Theme } from "@/core/ui/theme/theme";
import { FAVORITE_INDICATORS, FavoriteIndicator } from "@/core/ui/post_grid/tile/favorite_indicator";
import { GRID_LAYOUT_KINDS, GridLayoutKind } from "@/core/ui/post_grid/grid_layout_kind";
import { KeyBindingOverrides, isKeyBindingOverrides } from "@/core/ui/key_bindings/key_binding_overrides";
import { LIGHTBOX_MODES, LightboxMode } from "@/core/features/lightbox/lightbox_mode";
import { NATIVE_HEADER_MODES, NativeHeaderMode } from "@/core/app/post_list/overlay/native_header_mode";
import { ONE_TIME_ACTIONS, OneTimeAction } from "@/core/app/shared/storage/one_time_action";
import { THUMBNAIL_QUALITIES, ThumbnailQuality } from "@/core/features/thumbnails/thumbnail_quality";
import { TILE_HEART_VISIBILITIES, TileHeartVisibility } from "@/core/ui/post_grid/tile/tile_heart_visibility";
import { isInUnitInterval, isNumber, isString } from "@/core/utils/guard/unknown_utilities";
import { FAVORITES_SETTING_RANGES } from "@/core/app/favorites/desktop/side_panels/settings/favorites_setting_ranges";
import { FAVORITES_SIDE_PANEL_DEFINITIONS } from "@/core/app/favorites/desktop/side_panels/favorites_side_panel_definitions";
import { FavoritesCommand } from "@/core/app/favorites/desktop/commands/favorites_command";
import { FavoritesSidePanelId } from "@/core/app/favorites/desktop/side_panels/favorites_side_panel_id";
import { Guard } from "@/core/utils/guard/guard";
import { LightboxCommand } from "@/core/features/lightbox/desktop/commands/lightbox_command";
import { MOBILE_FAVORITES_SETTING_RANGES } from "@/core/app/favorites/mobile/settings/mobile_favorites_setting_ranges";
import { POST_LIST_SETTING_RANGES } from "@/core/app/post_list/post_list_setting_ranges";
import { SQUARE_ASPECT_RATIO } from "@/core/utils/geometry/square_aspect_ratio";
import { SteppedRange } from "@/core/utils/number/stepped_range";
import { StoredMapDefinition } from "@/core/utils/storage/stored_map_definition";
import { createListGuard } from "@/core/utils/guard/list_guard";
import { createOneOfGuard } from "@/core/utils/guard/one_of_guard";
import { createSetCodec } from "@/core/utils/codec/codec";
import { createStoredValueDefinition } from "@/core/utils/storage/stored_value_definition";

const isFavoritesColumnCount = createColumnCountGuard(FAVORITES_SETTING_RANGES.columnCount);

const POST_GRID = {
  layout: createStoredValueDefinition<GridLayoutKind>("column", createOneOfGuard(GRID_LAYOUT_KINDS)),
  columnCount: createStoredValueDefinition(5, isFavoritesColumnCount),
  thumbnailQuality: createStoredValueDefinition<ThumbnailQuality>("medium", createOneOfGuard(THUMBNAIL_QUALITIES)),
  tileHeartVisibility: createStoredValueDefinition<TileHeartVisibility>("off", createOneOfGuard(TILE_HEART_VISIBILITIES))
};

const LIGHTBOX = {
  mode: createStoredValueDefinition<LightboxMode>("full", createOneOfGuard(LIGHTBOX_MODES)),
  volume: createStoredValueDefinition(1, isInUnitInterval),
  muted: createStoredValueDefinition(false)
};

const isAspectRatioList = createListGuard((stored: unknown): stored is number => isNumber(stored) && stored > 0);
const NO_QUERIES: readonly string[] = [];
const NO_POST_IDS: readonly string[] = [];
const NO_ONE_TIME_ACTIONS: readonly OneTimeAction[] = [];
const DEFAULT_FAVORITE_ASPECT_RATIOS: readonly number[] = Array.from({ length: 24 }, () => SQUARE_ASPECT_RATIO);

export const APP_STORAGE_SCHEMA = {
  preferences: {
    shared: {
      postListEnabled: createStoredValueDefinition(false),
      apiCredentials: createStoredValueDefinition(""),
      theme: createStoredValueDefinition<Theme>(DEFAULT_THEME, createOneOfGuard(THEMES)),
      glassEnabled: createStoredValueDefinition(false),
      lightboxKeyBindingOverrides: createStoredValueDefinition<KeyBindingOverrides<LightboxCommand>>({}, isKeyBindingOverrides)
    },
    favorites: {
      grid: POST_GRID,
      splitViewGrid: {
        layout: POST_GRID.layout,
        columnCount: createStoredValueDefinition(4, isFavoritesColumnCount)
      },
      lightbox: {
        ...LIGHTBOX,
        details: {
          isOpen: createStoredValueDefinition(true)
        }
      },
      nativeHeaderVisible: createStoredValueDefinition(true),
      keyBindingOverrides: createStoredValueDefinition<KeyBindingOverrides<FavoritesCommand>>({}, isKeyBindingOverrides),
      activeSidePanel: createStoredValueDefinition<FavoritesSidePanelId | null>(
        null,
        createOneOfGuard<FavoritesSidePanelId | null>([null, ...Object.keys(FAVORITES_SIDE_PANEL_DEFINITIONS) as FavoritesSidePanelId[]])
      ),
      bulkDownload: {
        zipCapacityFiles: createStoredValueDefinition<BulkDownloadZipCapacity>(250, createOneOfGuard(BULK_DOWNLOAD_ZIP_CAPACITIES)),
        filenameCategories: createStoredValueDefinition<ReadonlySet<BulkDownloadFilenameCategory>>(
          new Set(BULK_DOWNLOAD_FILENAME_CATEGORIES),
          createSetCodec(createOneOfGuard(BULK_DOWNLOAD_FILENAME_CATEGORIES))
        )
      }
    },
    mobileFavorites: {
      grid: {
        layout: POST_GRID.layout,
        columnCount: createStoredValueDefinition(3, createColumnCountGuard(MOBILE_FAVORITES_SETTING_RANGES.columnCount)),
        thumbnailQuality: POST_GRID.thumbnailQuality
      }
    },
    postList: {
      grid: {
        ...POST_GRID,
        columnCount: createStoredValueDefinition(6, createColumnCountGuard(POST_LIST_SETTING_RANGES.columnCount)),
        favoriteIndicator: createStoredValueDefinition<FavoriteIndicator>("marked", createOneOfGuard(FAVORITE_INDICATORS))
      },
      infiniteScrollEnabled: createStoredValueDefinition(false),
      lightbox: {
        ...LIGHTBOX,
        details: {
          isOpen: createStoredValueDefinition(true)
        }
      },
      nativeHeaderMode: createStoredValueDefinition<NativeHeaderMode>("shown", createOneOfGuard(NATIVE_HEADER_MODES)),
      nativeSidebarVisible: createStoredValueDefinition(true)
    }
  },
  state: {
    favorites: new StoredMapDefinition({
      workspace: createStoredValueDefinition(DEFAULT_FAVORITES_WORKSPACE_SNAPSHOT, FAVORITES_WORKSPACE_SNAPSHOT_CODEC),
      aspectRatios: createStoredValueDefinition(DEFAULT_FAVORITE_ASPECT_RATIOS, isAspectRatioList),
      newFavoritePostIds: createStoredValueDefinition(NO_POST_IDS, createListGuard(isString))
    }),
    favoritesSearchHistory: createStoredValueDefinition(NO_QUERIES, createListGuard(isString)),
    favoritesTabStripVisible: createStoredValueDefinition(true),
    favoritesSearchOptionsVisible: createStoredValueDefinition(true),
    postListDockCollapsed: createStoredValueDefinition(false),
    postListPageStripVisible: createStoredValueDefinition(true),
    postListSearchHistory: createStoredValueDefinition(NO_QUERIES, createListGuard(isString)),
    completedOneTimeActions: createStoredValueDefinition(NO_ONE_TIME_ACTIONS, createListGuard(createOneOfGuard(ONE_TIME_ACTIONS)))
  }
};

function createColumnCountGuard({ min, max }: Pick<SteppedRange, "min" | "max">): Guard<number> {
  return (stored): stored is number => Number.isInteger(stored) && (stored as number) >= min && (stored as number) <= max;
}
