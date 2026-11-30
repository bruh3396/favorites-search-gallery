import "fake-indexeddb/auto";
import { IndexedDbHotlinkedUrls, IndexedDbHotlinkedUrlsDependencies } from "@/adapters/browser/hotlinked_urls/indexed_db_hotlinked_urls";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { HOTLINKS_DATABASE_CONFIGURATION } from "@/adapters/browser/hotlinked_urls/hotlinks_database_configuration";
import { IDBFactory } from "fake-indexeddb";
import { IndexedDbClient } from "@/adapters/browser/indexed_db/indexed_db_client";

const FILE_URL = "https://rule34.xxx/images//1234/a1b2c3.png";

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
});

function createHotlinkedUrls(): IndexedDbHotlinkedUrls {
  return new IndexedDbHotlinkedUrls({ indexedDbClient: new IndexedDbClient(HOTLINKS_DATABASE_CONFIGURATION) });
}

function createHotlinkedUrlsOver(runTransaction: () => Promise<unknown>): IndexedDbHotlinkedUrls {
  return new IndexedDbHotlinkedUrls({ indexedDbClient: { runTransaction } as unknown as IndexedDbHotlinkedUrlsDependencies["indexedDbClient"] });
}

describe("IndexedDbHotlinkedUrls", () => {
  test("reports a URL as hotlinked as soon as it is added", () => {
    const indexedDbHotlinkedUrls = createHotlinkedUrls();

    indexedDbHotlinkedUrls.add(FILE_URL);

    expect(indexedDbHotlinkedUrls.has(FILE_URL)).toBe(true);
  });

  test("restores the URLs an earlier session added once loaded", async() => {
    createHotlinkedUrls().add(FILE_URL);
    const indexedDbHotlinkedUrls = createHotlinkedUrls();

    expect(indexedDbHotlinkedUrls.has(FILE_URL)).toBe(false);
    indexedDbHotlinkedUrls.load();

    await vi.waitFor(() => expect(indexedDbHotlinkedUrls.has(FILE_URL)).toBe(true));
  });

  test("writes a URL it already holds only once", () => {
    const runTransaction = vi.fn(() => Promise.resolve());
    const indexedDbHotlinkedUrls = createHotlinkedUrlsOver(runTransaction);

    indexedDbHotlinkedUrls.add(FILE_URL);
    indexedDbHotlinkedUrls.add(FILE_URL);

    expect(runTransaction).toHaveBeenCalledOnce();
  });

  test("keeps working in memory when the database fails", async() => {
    const runTransaction = vi.fn(() => Promise.reject(new Error("blocked")));
    const indexedDbHotlinkedUrls = createHotlinkedUrlsOver(runTransaction);

    indexedDbHotlinkedUrls.load();
    indexedDbHotlinkedUrls.add(FILE_URL);
    await Promise.resolve();

    expect(indexedDbHotlinkedUrls.has(FILE_URL)).toBe(true);
  });
});
