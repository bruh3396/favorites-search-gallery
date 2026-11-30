import { AppDatabaseStoreName } from "@/adapters/browser/indexed_db/app_database_store_name";
import { IndexedDbClientConfiguration } from "@/adapters/browser/indexed_db/indexed_db_client";

export const APP_DATABASE_CONFIGURATION: IndexedDbClientConfiguration<AppDatabaseStoreName> = {
  databaseName: "favorites-search-gallery",
  version: 1,
  stores: {
    favorites: {},
    posts: { keyPath: "id" },
    snippets: { keyPath: "name" },
    tagCategories: {}
  }
};
