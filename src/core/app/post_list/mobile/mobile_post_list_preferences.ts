import { MOBILE_POST_LIST_APP_STORAGE_SCHEMA } from "@/core/app/post_list/mobile/mobile_post_list_app_storage_schema";
import { StoredTree } from "@/core/utils/storage/stored_tree";

export type MobilePostListPreferences = StoredTree<typeof MOBILE_POST_LIST_APP_STORAGE_SCHEMA.preferences>["mobilePostList"];
