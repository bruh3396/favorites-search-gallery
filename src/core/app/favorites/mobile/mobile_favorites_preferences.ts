import { MOBILE_FAVORITES_APP_STORAGE_SCHEMA } from "@/core/app/favorites/mobile/mobile_favorites_app_storage_schema";
import { StoredTree } from "@/core/utils/storage/stored_tree";

export type MobileFavoritesPreferences = StoredTree<typeof MOBILE_FAVORITES_APP_STORAGE_SCHEMA.preferences>["mobileFavorites"];
