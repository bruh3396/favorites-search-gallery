import { FAVORITES_APP_STORAGE_SCHEMA } from "@/core/app/favorites/desktop/favorites_app_storage_schema";
import { StoredTree } from "@/core/utils/storage/stored_tree";

export type FavoritesPreferences = StoredTree<typeof FAVORITES_APP_STORAGE_SCHEMA.preferences>["favorites"];
