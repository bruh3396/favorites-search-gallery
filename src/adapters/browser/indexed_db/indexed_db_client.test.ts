import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { APP_DATABASE_CONFIGURATION } from "@/adapters/browser/indexed_db/app_database_configuration";
import { AppDatabaseStoreName } from "@/adapters/browser/indexed_db/app_database_store_name";
import { IDBFactory } from "fake-indexeddb";
import { IndexedDbClient } from "@/adapters/browser/indexed_db/indexed_db_client";
import { IndexedDbUpgrade } from "@/adapters/browser/indexed_db/indexed_db_upgrade";

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
});

afterEach(() => {
  vi.restoreAllMocks();
});

function createIndexedDbClient(indexedDbUpgrade?: IndexedDbUpgrade): IndexedDbClient<AppDatabaseStoreName> {
  return new IndexedDbClient(APP_DATABASE_CONFIGURATION, indexedDbUpgrade);
}

function createUpgrade(): IndexedDbUpgrade {
  return {
    prepare: vi.fn(() => Promise.resolve((transaction: IDBTransaction): void => {
      transaction.objectStore("favorites").put(["1"], "owner");
    })),
    finish: vi.fn(() => Promise.resolve())
  };
}

async function readFavorites(indexedDbClient: IndexedDbClient<AppDatabaseStoreName>): Promise<unknown> {
  return (await indexedDbClient.runTransaction("favorites", "readonly", store => store.get("owner"))).result;
}

function openRaw(version: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("favorites-search-gallery", version);

    request.onsuccess = (): void => {
      request.result.close();
      resolve();
    };
    request.onerror = (): void => reject(request.error);
  });
}

function deleteRaw(): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase("favorites-search-gallery");

    request.onsuccess = (): void => resolve();
    request.onerror = (): void => reject(request.error);
  });
}

describe("IndexedDbClient", () => {
  test("returns what the requests read once the transaction commits", async() => {
    const indexedDbClient = createIndexedDbClient();

    await indexedDbClient.runTransaction("favorites", "readwrite", store => store.put(["1"], "owner"));
    const request = await indexedDbClient.runTransaction(
      "favorites",
      "readonly",
      store => store.get("owner") as IDBRequest<string[]>
    );

    expect(request.result).toEqual(["1"]);
  });

  test("rejects when the transaction aborts", async() => {
    const indexedDbClient = createIndexedDbClient();

    await indexedDbClient.runTransaction("posts", "readwrite", store => store.add({ id: "1" }));

    await expect(indexedDbClient.runTransaction("posts", "readwrite", store => store.add({ id: "1" }))).rejects.toThrow();
  });

  test("undoes every write of an aborted transaction", async() => {
    const indexedDbClient = createIndexedDbClient();

    await indexedDbClient.runTransaction("posts", "readwrite", store => store.add({ id: "1" }));
    await indexedDbClient.runTransaction("posts", "readwrite", store => {
      store.add({ id: "2" });
      store.add({ id: "1" });
    }).catch(() => undefined);
    const request = await indexedDbClient.runTransaction("posts", "readonly", store => store.get("2"));

    expect(request.result).toBeUndefined();
  });

  test("rejects when the database can't open, then opens on a later transaction", async() => {
    const indexedDbClient = createIndexedDbClient();

    await openRaw(2);
    await expect(indexedDbClient.runTransaction("posts", "readonly", store => store.count())).rejects.toThrow();
    await deleteRaw();

    expect((await indexedDbClient.runTransaction("posts", "readonly", store => store.count())).result).toBe(0);
  });

  test("lets a newer connection upgrade the database, then reopens", async() => {
    const indexedDbClient = createIndexedDbClient();

    await indexedDbClient.runTransaction("posts", "readwrite", store => store.add({ id: "1" }));
    await deleteRaw();

    expect((await indexedDbClient.runTransaction("posts", "readonly", store => store.count())).result).toBe(0);
  });

  test("writes what the upgrade prepares into a new database, then finishes the upgrade", async() => {
    const indexedDbUpgrade = createUpgrade();

    expect(await readFavorites(createIndexedDbClient(indexedDbUpgrade))).toEqual(["1"]);
    expect(indexedDbUpgrade.finish).toHaveBeenCalledOnce();
  });

  test("finishes the upgrade only once the database exists", async() => {
    const indexedDbUpgrade = createUpgrade();

    vi.mocked(indexedDbUpgrade.finish).mockImplementation(async() => {
      expect((await indexedDB.databases()).map(database => database.name)).toEqual(["favorites-search-gallery"]);
    });

    await readFavorites(createIndexedDbClient(indexedDbUpgrade));

    expect(indexedDbUpgrade.finish).toHaveBeenCalledOnce();
  });

  test("leaves an existing database untouched without preparing, but still finishes the upgrade", async() => {
    await createIndexedDbClient().runTransaction("favorites", "readwrite", store => store.put(["new"], "owner"));
    const indexedDbUpgrade = createUpgrade();

    expect(await readFavorites(createIndexedDbClient(indexedDbUpgrade))).toEqual(["new"]);
    expect(indexedDbUpgrade.prepare).not.toHaveBeenCalled();
    expect(indexedDbUpgrade.finish).toHaveBeenCalledOnce();
  });

  test("opens an existing database without waiting for the upgrade to finish", async() => {
    await createIndexedDbClient().runTransaction("favorites", "readwrite", store => store.put(["new"], "owner"));
    const indexedDbUpgrade = createUpgrade();

    vi.mocked(indexedDbUpgrade.finish).mockReturnValue(new Promise(() => undefined));

    expect(await readFavorites(createIndexedDbClient(indexedDbUpgrade))).toEqual(["new"]);
  });
});
