import { BULK_DOWNLOAD_FILENAME_CATEGORIES, BulkDownloadFilenameCategory } from "@/core/features/bulk_download/filename/bulk_download_filename_category";
import { BULK_DOWNLOAD_ZIP_CAPACITIES, BulkDownloadZipCapacity } from "@/core/features/bulk_download/zip/bulk_download_zip_capacity";
import { DEFAULT_FAVORITES_WORKSPACE_SNAPSHOT, FAVORITES_WORKSPACE_SNAPSHOT_CODEC } from "@/core/app/favorites/workspace/favorites_workspace_snapshot";
import { DEFAULT_THEME, THEMES, Theme } from "@/core/ui/theme/theme";
import { FAVORITES_TOOL_DEFINITIONS, FavoritesTool } from "@/core/app/favorites/favorites_tool";
import { GRID_LAYOUT_KINDS, GridLayoutKind } from "@/core/ui/post_grid/grid_layout_kind";
import { KeyBindingOverrides, isKeyBindingOverrides } from "@/core/ui/key_bindings/key_binding_overrides";
import { LIGHTBOX_MODES, LightboxMode } from "@/core/features/lightbox/lightbox_mode";
import { SAMPLES, Sample } from "@/core/app/samples/sample";
import { THUMBNAIL_QUALITIES, ThumbnailQuality } from "@/core/features/thumbnails/thumbnail_quality";
import { TILE_HEART_VISIBILITIES, TileHeartVisibility } from "@/core/ui/post_grid/tile/tile_heart_visibility";
import { isInUnitInterval, isNumber, isString } from "@/core/utils/guard/unknown_utilities";
import { FAVORITES_SETTING_RANGES } from "@/core/app/favorites/settings/favorites_setting_ranges";
import { FavoritesCommand } from "@/core/app/favorites/commands/favorites_command";
import { LightboxCommand } from "@/core/features/lightbox/commands/lightbox_command";
import { SQUARE_ASPECT_RATIO } from "@/core/utils/geometry/square_aspect_ratio";
import { StoredMapDefinition } from "@/core/utils/storage/stored_map_definition";
import { createListGuard } from "@/core/utils/guard/list_guard";
import { createOneOfGuard } from "@/core/utils/guard/one_of_guard";
import { createSetCodec } from "@/core/utils/codec/codec";
import { createStoredValueDefinition } from "@/core/utils/storage/stored_value_definition";

const POST_GRID = {
  layout: createStoredValueDefinition<GridLayoutKind>("column", createOneOfGuard(GRID_LAYOUT_KINDS)),
  columnCount: createStoredValueDefinition(4, isColumnCount),
  thumbnailQuality: createStoredValueDefinition<ThumbnailQuality>("high", createOneOfGuard(THUMBNAIL_QUALITIES)),
  tileHeartVisibility: createStoredValueDefinition<TileHeartVisibility>("off", createOneOfGuard(TILE_HEART_VISIBILITIES))
};

const LIGHTBOX = {
  mode: createStoredValueDefinition<LightboxMode>("full", createOneOfGuard(LIGHTBOX_MODES)),
  volume: createStoredValueDefinition(1, isInUnitInterval),
  muted: createStoredValueDefinition(false)
};

const isAspectRatioList = createListGuard((stored: unknown): stored is number => isNumber(stored) && stored > 0);
const NO_QUERIES: readonly string[] = [];
const NO_SAMPLES: readonly Sample[] = [];
const DEFAULT_FAVORITE_ASPECT_RATIOS: readonly number[] = Array.from({ length: 24 }, () => SQUARE_ASPECT_RATIO);

export const APP_STORAGE_SCHEMA = {
  preferences: {
    shared: {
      postListEnabled: createStoredValueDefinition(false),
      theme: createStoredValueDefinition<Theme>(DEFAULT_THEME, createOneOfGuard(THEMES)),
      glassEnabled: createStoredValueDefinition(false),
      lightboxKeyBindingOverrides: createStoredValueDefinition<KeyBindingOverrides<LightboxCommand>>({}, isKeyBindingOverrides)
    },
    favorites: {
      grid: POST_GRID,
      splitViewGrid: {
        layout: POST_GRID.layout,
        columnCount: createStoredValueDefinition(2, isColumnCount)
      },
      lightbox: {
        ...LIGHTBOX,
        details: {
          isOpen: createStoredValueDefinition(true)
        }
      },
      nativeHeaderVisible: createStoredValueDefinition(true),
      keyBindingOverrides: createStoredValueDefinition<KeyBindingOverrides<FavoritesCommand>>({}, isKeyBindingOverrides),
      activeTool: createStoredValueDefinition<FavoritesTool | null>(
        null,
        createOneOfGuard<FavoritesTool | null>([null, ...Object.keys(FAVORITES_TOOL_DEFINITIONS) as FavoritesTool[]])
      ),
      bulkDownload: {
        zipCapacityFiles: createStoredValueDefinition<BulkDownloadZipCapacity>(250, createOneOfGuard(BULK_DOWNLOAD_ZIP_CAPACITIES)),
        filenameCategories: createStoredValueDefinition<ReadonlySet<BulkDownloadFilenameCategory>>(
          new Set(BULK_DOWNLOAD_FILENAME_CATEGORIES),
          createSetCodec(createOneOfGuard(BULK_DOWNLOAD_FILENAME_CATEGORIES))
        )
      }
    },
    postList: {
      grid: POST_GRID,
      lightbox: {
        ...LIGHTBOX,
        details: {
          isOpen: createStoredValueDefinition(true)
        }
      },
      nativeSidebarVisible: createStoredValueDefinition(true)
    }
  },
  state: {
    favorites: new StoredMapDefinition({
      workspace: createStoredValueDefinition(DEFAULT_FAVORITES_WORKSPACE_SNAPSHOT, FAVORITES_WORKSPACE_SNAPSHOT_CODEC),
      aspectRatios: createStoredValueDefinition(DEFAULT_FAVORITE_ASPECT_RATIOS, isAspectRatioList)
    }),
    favoritesSearchHistory: createStoredValueDefinition(NO_QUERIES, createListGuard(isString)),
    favoritesTabStripVisible: createStoredValueDefinition(true),
    favoritesSearchOptionsVisible: createStoredValueDefinition(true),
    seededSamples: createStoredValueDefinition(NO_SAMPLES, createListGuard(createOneOfGuard(SAMPLES)))
  }
};

function isColumnCount(stored: unknown): stored is number {
  const { min, max } = FAVORITES_SETTING_RANGES.columnCount;
  return Number.isInteger(stored) && (stored as number) >= min && (stored as number) <= max;
}
