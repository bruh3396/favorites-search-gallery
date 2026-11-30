import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { APP_DATABASE_CONFIGURATION } from "@/adapters/browser/indexed_db/app_database_configuration";
import { AppDatabaseStoreName } from "@/adapters/browser/indexed_db/app_database_store_name";
import { IDBFactory } from "fake-indexeddb";
import { IndexedDbClient } from "@/adapters/browser/indexed_db/indexed_db_client";
import { V1Storage } from "@/adapters/browser/v1_storage/v1_storage";
import { V1StorageContents } from "@/adapters/browser/v1_storage/v1_storage_contents";
import { V1StorageMigration } from "@/adapters/browser/v1_storage/v1_storage_migration";
import { createPost } from "@/testing/post";
import { createSnippet } from "@/testing/snippet";

const V1_STORAGE_CONTENTS: V1StorageContents = {
  posts: [createPost({ id: "1" })],
  favoriteIdsByOwnerId: new Map([["owner", ["1"]]]),
  tagCategoryByTagName: new Map([["alice", "artist"]]),
  snippets: [createSnippet({ name: "cats" })]
};

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
});

afterEach(() => {
  vi.restoreAllMocks();
});

function createV1Storage(contents: V1StorageContents | null = V1_STORAGE_CONTENTS): Pick<V1Storage, "read" | "delete"> {
  return { read: vi.fn(() => Promise.resolve(contents)), delete: vi.fn(() => Promise.resolve()) };
}

async function readMigrated(v1Storage: Pick<V1Storage, "read" | "delete">): Promise<Record<string, unknown>> {
  const indexedDbClient = new IndexedDbClient(APP_DATABASE_CONFIGURATION, new V1StorageMigration(v1Storage));
  const get = async(appDatabaseStoreName: AppDatabaseStoreName, key: string): Promise<unknown> => (
    (await indexedDbClient.runTransaction(appDatabaseStoreName, "readonly", store => store.get(key))).result
  );
  return {
    posts: await get("posts", "1"),
    favorites: await get("favorites", "owner"),
    tagCategories: await get("tagCategories", "alice"),
    snippets: await get("snippets", "cats")
  };
}

describe("V1StorageMigration", () => {
  test("writes the 1.x storage contents into a new database, then deletes the 1.x storage", async() => {
    const v1Storage = createV1Storage();

    expect(await readMigrated(v1Storage)).toEqual({
      posts: createPost({ id: "1" }),
      favorites: ["1"],
      tagCategories: "artist",
      snippets: createSnippet({ name: "cats" })
    });
    expect(v1Storage.delete).toHaveBeenCalledOnce();
  });

  test("keeps writing when one write is rejected", async() => {
    const v1Storage = createV1Storage({
      ...V1_STORAGE_CONTENTS,
      posts: [createPost({ id: "1", score: 1 }), createPost({ id: "1", score: 2 })]
    });

    expect(await readMigrated(v1Storage)).toMatchObject({
      posts: { score: 1 },
      favorites: ["1"],
      tagCategories: "artist",
      snippets: { name: "cats" }
    });
  });

  test("creates an empty database when the 1.x storage holds nothing", async() => {
    const v1Storage = createV1Storage(null);

    expect(await readMigrated(v1Storage)).toEqual({
      posts: undefined,
      favorites: undefined,
      tagCategories: undefined,
      snippets: undefined
    });
    expect(v1Storage.delete).toHaveBeenCalledOnce();
  });
});
