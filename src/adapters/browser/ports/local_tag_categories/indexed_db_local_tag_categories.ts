import { AppDatabaseStoreName } from "@/adapters/browser/indexed_db/app_database_store_name";
import { IndexedDbClient } from "@/adapters/browser/indexed_db/indexed_db_client";
import { LocalTagCategories } from "@/core/boundary/ports/local_tag_categories/local_tag_categories";
import { TagCategory } from "@/core/domain/tag/tag_category";

const STORE_NAME: AppDatabaseStoreName = "tagCategories";

export class IndexedDbLocalTagCategories implements LocalTagCategories {
  constructor(private readonly indexedDbClient: IndexedDbClient<AppDatabaseStoreName>) { }

  public async getAll(): Promise<ReadonlyMap<string, TagCategory>> {
    const { tagNames, tagCategories } = await this.indexedDbClient.runTransaction(STORE_NAME, "readonly", store => ({
      tagNames: store.getAllKeys() as IDBRequest<string[]>,
      tagCategories: store.getAll() as IDBRequest<TagCategory[]>
    }));
    return new Map(tagNames.result.map((tagName, index) => [tagName, tagCategories.result[index]]));
  }

  public async setMany(tagCategories: ReadonlyMap<string, TagCategory>): Promise<void> {
    await this.indexedDbClient.runTransaction(
      STORE_NAME,
      "readwrite",
      store => tagCategories.forEach((category, tagName) => store.put(category, tagName))
    );
  }
}
