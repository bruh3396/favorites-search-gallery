import { HotlinksDatabaseStoreName } from "@/adapters/browser/hotlinked_urls/hotlinks_database_store_name";
import { IndexedDbClientConfiguration } from "@/adapters/browser/indexed_db/indexed_db_client";

export const HOTLINKS_DATABASE_CONFIGURATION: IndexedDbClientConfiguration<HotlinksDatabaseStoreName> = {
  databaseName: "favorites-search-gallery-hotlinks",
  version: 1,
  stores: {
    hotlinkedUrls: {}
  }
};
