import { BULK_DOWNLOAD_FILENAME_CATEGORIES, BulkDownloadFilenameCategory } from "@/core/features/bulk_download/filename/bulk_download_filename_category";
import { BULK_DOWNLOAD_ZIP_CAPACITIES, BulkDownloadZipCapacity } from "@/core/features/bulk_download/zip/bulk_download_zip_capacity";
import { KeyBindingOverrides, isKeyBindingOverrides } from "@/core/ui/key_bindings/key_binding_overrides";
import { FAVORITES_SETTING_RANGES } from "@/core/app/favorites/desktop/side_panels/settings/favorites_setting_ranges";
import { FAVORITES_SIDE_PANEL_DEFINITIONS } from "@/core/app/favorites/desktop/side_panels/favorites_side_panel_definitions";
import { FavoritesCommand } from "@/core/app/favorites/desktop/commands/favorites_command";
import { FavoritesSidePanelId } from "@/core/app/favorites/desktop/side_panels/favorites_side_panel_id";
import { LIGHTBOX_PREFERENCES_SCHEMA } from "@/core/app/shared/storage/lightbox_preferences_schema";
import { POST_GRID_PREFERENCES_SCHEMA } from "@/core/app/shared/storage/post_grid_preferences_schema";
import { createColumnCountGuard } from "@/core/app/shared/storage/column_count_guard";
import { createOneOfGuard } from "@/core/utils/guard/one_of_guard";
import { createSetCodec } from "@/core/utils/codec/codec";
import { createStoredValueDefinition } from "@/core/utils/storage/stored_value_definition";

const isFavoritesColumnCount = createColumnCountGuard(FAVORITES_SETTING_RANGES.columnCount);

export const FAVORITES_APP_STORAGE_SCHEMA = {
  preferences: {
    favorites: {
      grid: {
        ...POST_GRID_PREFERENCES_SCHEMA,
        columnCount: createStoredValueDefinition(5, isFavoritesColumnCount)
      },
      splitViewGrid: {
        layout: POST_GRID_PREFERENCES_SCHEMA.layout,
        columnCount: createStoredValueDefinition(4, isFavoritesColumnCount)
      },
      lightbox: LIGHTBOX_PREFERENCES_SCHEMA,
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
    }
  },
  state: {
    favoritesTabStripVisible: createStoredValueDefinition(true),
    favoritesSearchOptionsVisible: createStoredValueDefinition(true)
  }
};
