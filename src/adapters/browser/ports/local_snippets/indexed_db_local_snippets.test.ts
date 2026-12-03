import "fake-indexeddb/auto";
import { beforeEach, describe, expect, test } from "vitest";
import { APP_DATABASE_CONFIGURATION } from "@/adapters/browser/indexed_db/app_database_configuration";
import { IDBFactory } from "fake-indexeddb";
import { IndexedDbClient } from "@/adapters/browser/indexed_db/indexed_db_client";
import { IndexedDbLocalSnippets } from "@/adapters/browser/ports/local_snippets/indexed_db_local_snippets";
import { createSnippet } from "@/testing/snippet";

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
});

function createLocalSnippets(): IndexedDbLocalSnippets {
  return new IndexedDbLocalSnippets(new IndexedDbClient(APP_DATABASE_CONFIGURATION));
}

describe("IndexedDbLocalSnippets", () => {
  test("reads back what it wrote", async() => {
    const localSnippets = createLocalSnippets();

    await localSnippets.set(createSnippet({ name: "fruits" }));
    await localSnippets.set(createSnippet({ name: "pets" }));

    expect(await localSnippets.getAll()).toEqual([createSnippet({ name: "fruits" }), createSnippet({ name: "pets" })]);
  });

  test("overwrites a snippet with the same name", async() => {
    const localSnippets = createLocalSnippets();

    await localSnippets.set(createSnippet({ name: "fruits", query: "apple" }));
    await localSnippets.set(createSnippet({ name: "fruits", query: "banana" }));

    expect(await localSnippets.getAll()).toEqual([createSnippet({ name: "fruits", query: "banana" })]);
  });

  test("renames a snippet, dropping its previous name", async() => {
    const localSnippets = createLocalSnippets();

    await localSnippets.set(createSnippet({ name: "fruits" }));
    await localSnippets.set(createSnippet({ name: "pets" }));
    await localSnippets.rename("fruits", createSnippet({ name: "produce", query: "banana" }));

    expect(await localSnippets.getAll()).toEqual([createSnippet({ name: "pets" }), createSnippet({ name: "produce", query: "banana" })]);
  });

  test("renames a snippet when only its case changes", async() => {
    const localSnippets = createLocalSnippets();

    await localSnippets.set(createSnippet({ name: "fruits" }));
    await localSnippets.rename("fruits", createSnippet({ name: "Fruits" }));

    expect(await localSnippets.getAll()).toEqual([createSnippet({ name: "Fruits" })]);
  });

  test("keeps a snippet renamed to its own name", async() => {
    const localSnippets = createLocalSnippets();

    await localSnippets.set(createSnippet({ name: "fruits", query: "apple" }));
    await localSnippets.rename("fruits", createSnippet({ name: "fruits", query: "banana" }));

    expect(await localSnippets.getAll()).toEqual([createSnippet({ name: "fruits", query: "banana" })]);
  });

  test("deletes snippets by name, ignoring missing names", async() => {
    const localSnippets = createLocalSnippets();

    await localSnippets.set(createSnippet({ name: "fruits" }));
    await localSnippets.set(createSnippet({ name: "pets" }));
    await localSnippets.set(createSnippet({ name: "produce" }));
    await localSnippets.delete(["fruits", "produce", "missing"]);

    expect(await localSnippets.getAll()).toEqual([createSnippet({ name: "pets" })]);
  });
});
