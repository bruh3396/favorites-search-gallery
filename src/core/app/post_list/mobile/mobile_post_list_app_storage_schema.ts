import { FAVORITE_INDICATORS, FavoriteIndicator } from "@/core/ui/post_grid/tile/favorite_indicator";
import { LIGHTBOX_PREFERENCES_SCHEMA } from "@/core/app/shared/storage/lightbox_preferences_schema";
import { MOBILE_POST_LIST_SETTING_RANGES } from "@/core/app/post_list/mobile/settings/mobile_post_list_setting_ranges";
import { POST_GRID_PREFERENCES_SCHEMA } from "@/core/app/shared/storage/post_grid_preferences_schema";
import { createColumnCountGuard } from "@/core/app/shared/storage/column_count_guard";
import { createOneOfGuard } from "@/core/utils/guard/one_of_guard";
import { createStoredValueDefinition } from "@/core/utils/storage/stored_value_definition";

export const MOBILE_POST_LIST_APP_STORAGE_SCHEMA = {
  preferences: {
    mobilePostList: {
      grid: {
        layout: POST_GRID_PREFERENCES_SCHEMA.layout,
        columnCount: createStoredValueDefinition(2, createColumnCountGuard(MOBILE_POST_LIST_SETTING_RANGES.columnCount)),
        thumbnailQuality: POST_GRID_PREFERENCES_SCHEMA.thumbnailQuality,
        tileHeartVisibility: POST_GRID_PREFERENCES_SCHEMA.tileHeartVisibility,
        favoriteIndicator: createStoredValueDefinition<FavoriteIndicator>("marked", createOneOfGuard(FAVORITE_INDICATORS))
      },
      lightbox: LIGHTBOX_PREFERENCES_SCHEMA
    }
  }
};
