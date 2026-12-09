import { describe, expect, test } from "vitest";
import { MemoryRemoteTagSuggestions } from "@/adapters/memory/ports/remote_tag_suggestions/memory_remote_tag_suggestions";

describe("MemoryRemoteTagSuggestions", () => {
  test("suggests the tags it holds that start with the prefix", async() => {
    const remoteTagSuggestions = new MemoryRemoteTagSuggestions({
      remoteTagSuggestions: [{ tagName: "solo" }, { tagName: "smile" }, { tagName: "some_artist" }]
    });

    expect(await remoteTagSuggestions.fetch("so")).toEqual([{ tagName: "solo" }, { tagName: "some_artist" }]);
  });

  test("suggests nothing by default", async() => {
    expect(await new MemoryRemoteTagSuggestions().fetch("so")).toEqual([]);
  });
});
