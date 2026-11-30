import { IndexedDbUpgrade } from "@/adapters/browser/indexed_db/indexed_db_upgrade";

export interface IndexedDbClientConfiguration<StoreName extends string> {
  readonly databaseName: string;
  readonly version: number;
  readonly stores: Readonly<Record<StoreName, IDBObjectStoreParameters>>;
}

export class IndexedDbClient<StoreName extends string> {
  private connection: Promise<IDBDatabase> | undefined;

  constructor(
    private readonly configuration: IndexedDbClientConfiguration<StoreName>,
    private readonly indexedDbUpgrade?: IndexedDbUpgrade
  ) {}

  public async runTransaction<T>(
    storeName: StoreName,
    mode: IDBTransactionMode,
    issueRequests: (store: IDBObjectStore) => T
  ): Promise<T> {
    const database = await this.open();
    return new Promise((resolve, reject) => {
      const transaction = database.transaction(storeName, mode);
      const result = issueRequests(transaction.objectStore(storeName));

      transaction.oncomplete = (): void => resolve(result);
      transaction.onabort = (): void => reject(transaction.error);
    });
  }

  private open(): Promise<IDBDatabase> {
    this.connection ??= this.connect().catch((error: unknown) => {
      this.connection = undefined;
      throw error;
    });
    return this.connection;
  }

  private async connect(): Promise<IDBDatabase> {
    const writeUpgrade = await this.indexedDbUpgrade?.prepare();
    const database = await this.openDatabase(writeUpgrade);

    await this.indexedDbUpgrade?.finish();
    return database;
  }

  private openDatabase(writeUpgrade: ((transaction: IDBTransaction) => void) | undefined): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.configuration.databaseName, this.configuration.version);

      request.onupgradeneeded = (): void => {
        createStores(request.result, this.configuration.stores);
        writeUpgrade?.(request.transaction!);
      };
      request.onsuccess = (): void => {
        request.result.onversionchange = (): void => {
          request.result.close();
          this.connection = undefined;
        };
        resolve(request.result);
      };
      request.onerror = (): void => reject(request.error);
    });
  }
}

function createStores(database: IDBDatabase, stores: Readonly<Record<string, IDBObjectStoreParameters>>): void {
  for (const [name, parameters] of Object.entries(stores)) {
    database.createObjectStore(name, parameters);
  }
}
