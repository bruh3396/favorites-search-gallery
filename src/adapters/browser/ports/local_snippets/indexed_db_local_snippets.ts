import { AppDatabaseStoreName } from "@/adapters/browser/indexed_db/app_database_store_name";
import { IndexedDbClient } from "@/adapters/browser/indexed_db/indexed_db_client";
import { LocalSnippets } from "@/core/boundary/ports/local_snippets/local_snippets";
import { Snippet } from "@/core/domain/snippet/snippet";

const STORE_NAME: AppDatabaseStoreName = "snippets";

export class IndexedDbLocalSnippets implements LocalSnippets {
  constructor(private readonly indexedDbClient: IndexedDbClient<AppDatabaseStoreName>) { }

  public async getAll(): Promise<readonly Readonly<Snippet>[]> {
    const request = await this.indexedDbClient.runTransaction(STORE_NAME, "readonly", store => store.getAll() as IDBRequest<Snippet[]>);
    return request.result;
  }

  public async set(snippet: Readonly<Snippet>): Promise<void> {
    await this.indexedDbClient.runTransaction(STORE_NAME, "readwrite", store => store.put(snippet));
  }

  public async rename(previousName: string, snippet: Readonly<Snippet>): Promise<void> {
    await this.indexedDbClient.runTransaction(STORE_NAME, "readwrite", store => {
      store.delete(previousName);
      store.put(snippet);
    });
  }

  public async delete(names: readonly string[]): Promise<void> {
    await this.indexedDbClient.runTransaction(STORE_NAME, "readwrite", store => {
      for (const name of names) {
        store.delete(name);
      }
    });
  }
}
