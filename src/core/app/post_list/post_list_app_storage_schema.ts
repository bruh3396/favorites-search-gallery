import { FAVORITE_INDICATORS, FavoriteIndicator } from "@/core/ui/post_grid/tile/favorite_indicator";
import { NATIVE_HEADER_MODES, NativeHeaderMode } from "@/core/app/post_list/overlay/native_header_mode";
import { LIGHTBOX_PREFERENCES_SCHEMA } from "@/core/app/shared/storage/lightbox_preferences_schema";
import { POST_GRID_PREFERENCES_SCHEMA } from "@/core/app/shared/storage/post_grid_preferences_schema";
import { POST_LIST_SETTING_RANGES } from "@/core/app/post_list/post_list_setting_ranges";
import { createColumnCountGuard } from "@/core/app/shared/storage/column_count_guard";
import { createListGuard } from "@/core/utils/guard/list_guard";
import { createOneOfGuard } from "@/core/utils/guard/one_of_guard";
import { createStoredValueDefinition } from "@/core/utils/storage/stored_value_definition";
import { isString } from "@/core/utils/guard/unknown_utilities";

const NO_QUERIES: readonly string[] = [];

export const POST_LIST_APP_STORAGE_SCHEMA = {
  preferences: {
    postList: {
      grid: {
        ...POST_GRID_PREFERENCES_SCHEMA,
        columnCount: createStoredValueDefinition(6, createColumnCountGuard(POST_LIST_SETTING_RANGES.columnCount)),
        favoriteIndicator: createStoredValueDefinition<FavoriteIndicator>("marked", createOneOfGuard(FAVORITE_INDICATORS))
      },
      infiniteScrollEnabled: createStoredValueDefinition(false),
      lightbox: LIGHTBOX_PREFERENCES_SCHEMA,
      nativeHeaderMode: createStoredValueDefinition<NativeHeaderMode>("shown", createOneOfGuard(NATIVE_HEADER_MODES)),
      nativeSidebarVisible: createStoredValueDefinition(true)
    }
  },
  state: {
    postListDockCollapsed: createStoredValueDefinition(false),
    postListPageStripVisible: createStoredValueDefinition(true),
    postListSearchHistory: createStoredValueDefinition(NO_QUERIES, createListGuard(isString))
  }
};
