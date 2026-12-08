import { describe, expect, test } from "vitest";
import { buildFavoritesSearchOptions } from "@/core/features/favorites/testing/favorites_search_options_builder";
import { narrowFavoritesSearchOptions } from "@/core/features/favorites/search/favorites_search_options_narrower";

describe("narrowFavoritesSearchOptions", () => {
  test("appends the literals to the query", () => {
    expect(narrowFavoritesSearchOptions(buildFavoritesSearchOptions({ query: "apple" }), ["banana", "-cherry"]).query).toBe("apple banana -cherry");
  });

  test("uses the literals alone on an empty query", () => {
    expect(narrowFavoritesSearchOptions(buildFavoritesSearchOptions({ query: " " }), ["banana"]).query).toBe("banana");
  });

  test("moves an inversion into the query", () => {
    const { query, isInverted } = narrowFavoritesSearchOptions(buildFavoritesSearchOptions({ query: "apple", isInverted: true }), ["banana"]);

    expect([query, isInverted]).toEqual(["-( apple ) banana", false]);
  });

  test("keeps the other options", () => {
    const favoritesSearchOptions = buildFavoritesSearchOptions({ sortKey: "score", isShuffled: true });

    expect(narrowFavoritesSearchOptions(favoritesSearchOptions, ["banana"])).toEqual({ ...favoritesSearchOptions, query: "banana" });
  });
});
