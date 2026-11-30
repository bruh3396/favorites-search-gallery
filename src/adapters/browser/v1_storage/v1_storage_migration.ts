import { IndexedDbUpgrade } from "@/adapters/browser/indexed_db/indexed_db_upgrade";
import { V1Storage } from "@/adapters/browser/v1_storage/v1_storage";

export class V1StorageMigration implements IndexedDbUpgrade {
  constructor(private readonly v1Storage: Pick<V1Storage, "read" | "delete">) {}

  public async prepare(): Promise<(transaction: IDBTransaction) => void> {
    const v1StorageContents = await this.v1Storage.read();
    return (transaction): void => {
      if (v1StorageContents === null) {
        return;
      }
      const { posts, favoriteIdsByOwnerId, tagCategoryByTagName, snippets } = v1StorageContents;

      posts.forEach(post => addIfAbsent(transaction.objectStore("posts"), post));
      favoriteIdsByOwnerId.forEach((favoriteIds, ownerId) => addIfAbsent(transaction.objectStore("favorites"), favoriteIds, ownerId));
      tagCategoryByTagName.forEach((tagCategory, tagName) => addIfAbsent(transaction.objectStore("tagCategories"), tagCategory, tagName));
      snippets.forEach(snippet => addIfAbsent(transaction.objectStore("snippets"), snippet));
    };
  }

  public finish(): Promise<void> {
    return this.v1Storage.delete();
  }
}

function addIfAbsent(store: IDBObjectStore, value: unknown, key?: IDBValidKey): void {
  store.add(value, key).onerror = (event): void => {
    event.preventDefault();
    event.stopPropagation();
  };
}
