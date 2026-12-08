import { describe, expect, test } from "vitest";
import { SearchQuery } from "@/core/domain/search/expressions/search_query";
import { Tagged } from "@/core/domain/tag/tagged";
import { createTagged } from "@/core/domain/tag/testing/tagged";
import { parseSearchTerm } from "@/core/domain/search/syntax/parsers/search_term_parser";

const appleTagged = createTagged(["red", "fruit", "sweet"]);
const cherryTagged = createTagged(["red", "fruit"]);
const lemonTagged = createTagged(["yellow", "fruit", "sour"]);
const taggeds = [appleTagged, cherryTagged, lemonTagged];

function createQuery(andTerms: string[], orGroups: string[][] = []): SearchQuery<Tagged> {
  return new SearchQuery(andTerms.map(parseSearchTerm), orGroups.map(group => group.map(parseSearchTerm)));
}

describe("SearchQuery", () => {
  describe("filter", () => {
    test("keeps every item for an empty query", () => {
      expect(new SearchQuery<Tagged>().filter(taggeds)).toEqual(taggeds);
    });

    test("keeps items matching every and-term", () => {
      expect(createQuery(["red", "fruit"]).filter(taggeds)).toEqual([appleTagged, cherryTagged]);
    });

    test("keeps items matching a negated term's absence", () => {
      expect(createQuery(["-red"]).filter(taggeds)).toEqual([lemonTagged]);
    });

    test("keeps items matching any term of each or-group", () => {
      expect(createQuery([], [["sweet", "sour"]]).filter(taggeds)).toEqual([appleTagged, lemonTagged]);
    });

    test("requires every or-group to match", () => {
      expect(createQuery([], [["sweet", "sour"], ["red"]]).filter(taggeds)).toEqual([appleTagged]);
    });

    test("combines and-terms with or-groups", () => {
      expect(createQuery(["fruit"], [["yellow", "sweet"]]).filter(taggeds)).toEqual([appleTagged, lemonTagged]);
    });
  });
});
