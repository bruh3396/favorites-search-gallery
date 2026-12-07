import { describe, expect, test } from "vitest";
import { MemoryRemoteTagDictionary } from "@/adapters/memory/ports/remote_tag_dictionary/memory_remote_tag_dictionary";

describe("MemoryRemoteTagDictionary", () => {
  describe("fetch", () => {
    test("finds the categories it was given", async() => {
      const tagCategoryLookup = await new MemoryRemoteTagDictionary(new Map([["alice", "character" as const]])).fetch();

      expect([tagCategoryLookup("alice"), tagCategoryLookup("bob")]).toEqual(["character", undefined]);
    });

    test("finds nothing by default", async() => {
      expect((await new MemoryRemoteTagDictionary().fetch())("alice")).toBeUndefined();
    });
  });
});
