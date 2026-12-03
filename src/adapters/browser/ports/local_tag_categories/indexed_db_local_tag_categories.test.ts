import "fake-indexeddb/auto";
import { beforeEach, describe, expect, test } from "vitest";
import { APP_DATABASE_CONFIGURATION } from "@/adapters/browser/indexed_db/app_database_configuration";
import { IDBFactory } from "fake-indexeddb";
import { IndexedDbClient } from "@/adapters/browser/indexed_db/indexed_db_client";
import { IndexedDbLocalTagCategories } from "@/adapters/browser/ports/local_tag_categories/indexed_db_local_tag_categories";

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
});

function createLocalTagCategories(): IndexedDbLocalTagCategories {
  return new IndexedDbLocalTagCategories(new IndexedDbClient(APP_DATABASE_CONFIGURATION));
}

describe("IndexedDbLocalTagCategories", () => {
  test("reads back everything it wrote", async() => {
    const localTagCategories = createLocalTagCategories();

    await localTagCategories.setMany(new Map([["alice", "character"], ["bob", "artist"]]));

    expect(await localTagCategories.getAll()).toEqual(new Map([["alice", "character"], ["bob", "artist"]]));
  });

  test("reads nothing from an empty store", async() => {
    expect(await createLocalTagCategories().getAll()).toEqual(new Map());
  });

  test("overwrites a tag's category", async() => {
    const localTagCategories = createLocalTagCategories();

    await localTagCategories.setMany(new Map([["alice", "general"]]));
    await localTagCategories.setMany(new Map([["alice", "character"]]));

    expect(await localTagCategories.getAll()).toEqual(new Map([["alice", "character"]]));
  });
});
