import { describe, expect, test, vi } from "vitest";
import { Rule34RemoteTagCategories } from "@/adapters/rule34/ports/remote_tag_categories/rule34_remote_tag_categories";

function fetchCategories(bodyByQuery: ReadonlyMap<string, unknown>, tagNames: readonly string[]): Promise<ReadonlyMap<string, string>> {
  const fetch = vi.fn((url: string) => {
    const body = bodyByQuery.get(new URL(url).searchParams.get("q") ?? "");
    return body === undefined ? Promise.reject(new Error("offline")) : Promise.resolve(Response.json(body));
  });
  return new Rule34RemoteTagCategories({ fetch }).fetch(tagNames);
}

describe("Rule34RemoteTagCategories", () => {
  test("reads each tag's category from its exact autocomplete suggestion", async() => {
    const bodyByQuery = new Map([
      ["some_character", [{ value: "some_character_(cosplay)", type: "general" }, { value: "some_character", type: "character" }]],
      ["some_artist", [{ value: "some_artist", type: "artist" }]]
    ]);

    const tagCategories = await fetchCategories(bodyByQuery, ["some_character", "some_artist"]);

    expect(tagCategories).toEqual(new Map([["some_character", "character"], ["some_artist", "artist"]]));
  });

  test("leaves out a tag without an exact suggestion", async() => {
    const bodyByQuery = new Map([["some_char", [{ value: "some_character", type: "character" }]]]);

    expect(await fetchCategories(bodyByQuery, ["some_char"])).toEqual(new Map());
  });

  test.each([
    ["an unknown category", [{ value: "solo", type: "vibe" }]],
    ["a suggestion without a category", [{ value: "solo" }]],
    ["a body that isn't a list", { value: "solo", type: "general" }]
  ])("leaves out a tag answered with %s", async(_, body) => {
    expect(await fetchCategories(new Map([["solo", body]]), ["solo"])).toEqual(new Map());
  });

  test("keeps the tags it read when another's request fails", async() => {
    const bodyByQuery = new Map([["solo", [{ value: "solo", type: "general" }]]]);

    expect(await fetchCategories(bodyByQuery, ["solo", "offline"])).toEqual(new Map([["solo", "general"]]));
  });
});
