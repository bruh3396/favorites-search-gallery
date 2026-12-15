import { MOBILE_FAVORITES_SETTING_RANGES } from "@/core/app/favorites/mobile/settings/mobile_favorites_setting_ranges";
import { POST_GRID_PREFERENCES_SCHEMA } from "@/core/app/shared/storage/post_grid_preferences_schema";
import { createColumnCountGuard } from "@/core/app/shared/storage/column_count_guard";
import { createStoredValueDefinition } from "@/core/utils/storage/stored_value_definition";

export const MOBILE_FAVORITES_APP_STORAGE_SCHEMA = {
  preferences: {
    mobileFavorites: {
      grid: {
        layout: POST_GRID_PREFERENCES_SCHEMA.layout,
        columnCount: createStoredValueDefinition(3, createColumnCountGuard(MOBILE_FAVORITES_SETTING_RANGES.columnCount)),
        thumbnailQuality: POST_GRID_PREFERENCES_SCHEMA.thumbnailQuality
      }
    }
  }
};
