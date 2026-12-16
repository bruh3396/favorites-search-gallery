import { POST_LIST_APP_STORAGE_SCHEMA } from "@/core/app/post_list/desktop/post_list_app_storage_schema";
import { StoredTree } from "@/core/utils/storage/stored_tree";

export type PostListPreferences = StoredTree<typeof POST_LIST_APP_STORAGE_SCHEMA.preferences>["postList"];
