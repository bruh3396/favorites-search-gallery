import { DEFAULT_FAVORITES_WORKSPACE_SNAPSHOT, FAVORITES_WORKSPACE_SNAPSHOT_CODEC } from "@/core/features/favorites/workspace/favorites_workspace_snapshot";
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
import { Size } from "@/core/utils/geometry/size";
import { StoredMapDefinition } from "@/core/utils/storage/stored_map_definition";
import { createFieldsGuard } from "@/core/utils/guard/fields_guard";
import { createListGuard } from "@/core/utils/guard/list_guard";
import { createOneOfGuard } from "@/core/utils/guard/one_of_guard";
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

const isSizeList = createListGuard(createFieldsGuard<Size>({ width: isNumber, height: isNumber }));
const NO_QUERIES: readonly string[] = [];
const NO_SAMPLES: readonly Sample[] = [];
const PLACEHOLDER_FAVORITE_SIZES: readonly Size[] = Array.from({ length: 24 }, () => ({ width: 1, height: 1 }));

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
      lightbox: {
        ...LIGHTBOX,
        details: {
          isOpen: createStoredValueDefinition(true)
        }
      },
      pagination: {
        pageSize: createStoredValueDefinition(50, isPageSize),
        infiniteScroll: createStoredValueDefinition(false)
      },
      nativeHeaderVisible: createStoredValueDefinition(true),
      keyBindingOverrides: createStoredValueDefinition<KeyBindingOverrides<FavoritesCommand>>({}, isKeyBindingOverrides),
      activeTool: createStoredValueDefinition<FavoritesTool | null>(
        null,
        createOneOfGuard<FavoritesTool | null>([null, ...Object.keys(FAVORITES_TOOL_DEFINITIONS) as FavoritesTool[]])
      )
    },
    postList: {
      grid: POST_GRID,
      lightbox: LIGHTBOX
    }
  },
  state: {
    favorites: new StoredMapDefinition({
      workspace: createStoredValueDefinition(DEFAULT_FAVORITES_WORKSPACE_SNAPSHOT, FAVORITES_WORKSPACE_SNAPSHOT_CODEC),
      sizes: createStoredValueDefinition(PLACEHOLDER_FAVORITE_SIZES, isSizeList)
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

function isPageSize(stored: unknown): stored is number {
  return Number.isInteger(stored) && (stored as number) >= 1;
}
