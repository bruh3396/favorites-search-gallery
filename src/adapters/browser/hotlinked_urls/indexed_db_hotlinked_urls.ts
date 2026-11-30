import { HotlinksDatabaseStoreName } from "@/adapters/browser/hotlinked_urls/hotlinks_database_store_name";
import { IndexedDbClient } from "@/adapters/browser/indexed_db/indexed_db_client";

const STORE_NAME: HotlinksDatabaseStoreName = "hotlinkedUrls";

export interface IndexedDbHotlinkedUrlsDependencies {
  indexedDbClient: Pick<IndexedDbClient<HotlinksDatabaseStoreName>, "runTransaction">;
}

export class IndexedDbHotlinkedUrls {
  private readonly urls = new Set<string>();

  constructor(private readonly dependencies: IndexedDbHotlinkedUrlsDependencies) {}

  public load(): void {
    this.dependencies.indexedDbClient.runTransaction(STORE_NAME, "readonly", store => store.getAllKeys())
      .then(request => request.result.forEach(url => this.urls.add(String(url))))
      .catch(() => {});
  }

  public has(url: string): boolean {
    return this.urls.has(url);
  }

  public add(url: string): void {
    if (this.urls.has(url)) {
      return;
    }
    this.urls.add(url);
    this.dependencies.indexedDbClient.runTransaction(STORE_NAME, "readwrite", store => store.put(true, url)).catch(() => {});
  }
}
