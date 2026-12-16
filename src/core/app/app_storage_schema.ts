import { FAVORITES_APP_STORAGE_SCHEMA } from "@/core/app/favorites/desktop/favorites_app_storage_schema";
import { FAVORITES_STORAGE_SCHEMA } from "@/core/app/favorites/favorites_storage_schema";
import { MOBILE_FAVORITES_APP_STORAGE_SCHEMA } from "@/core/app/favorites/mobile/mobile_favorites_app_storage_schema";
import { MOBILE_POST_LIST_APP_STORAGE_SCHEMA } from "@/core/app/post_list/mobile/mobile_post_list_app_storage_schema";
import { POST_LIST_APP_STORAGE_SCHEMA } from "@/core/app/post_list/desktop/post_list_app_storage_schema";
import { POST_LIST_STORAGE_SCHEMA } from "@/core/app/post_list/post_list_storage_schema";
import { SHARED_STORAGE_SCHEMA } from "@/core/app/shared/storage/shared_storage_schema";

export const APP_STORAGE_SCHEMA = {
  preferences: {
    ...SHARED_STORAGE_SCHEMA.preferences,
    ...FAVORITES_APP_STORAGE_SCHEMA.preferences,
    ...MOBILE_FAVORITES_APP_STORAGE_SCHEMA.preferences,
    ...POST_LIST_APP_STORAGE_SCHEMA.preferences,
    ...MOBILE_POST_LIST_APP_STORAGE_SCHEMA.preferences
  },
  state: {
    ...SHARED_STORAGE_SCHEMA.state,
    ...FAVORITES_STORAGE_SCHEMA.state,
    ...FAVORITES_APP_STORAGE_SCHEMA.state,
    ...MOBILE_FAVORITES_APP_STORAGE_SCHEMA.state,
    ...POST_LIST_STORAGE_SCHEMA.state,
    ...POST_LIST_APP_STORAGE_SCHEMA.state
  }
};
