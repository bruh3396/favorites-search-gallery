import { describe, expect, test } from "vitest";
import { parseExactSearchTerm } from "@/core/domain/search/syntax/parsers/exact_search_term_parser";
import { parseWildcardSearchTerm } from "@/core/domain/search/syntax/parsers/wildcard_search_term_parser";

describe("SearchTerm", () => {
  describe("literal", () => {
    test("returns the bare value for a positive term", () => {
      expect(parseExactSearchTerm("banana").literal).toBe("banana");
    });

    test("restores the leading dash for a negated term", () => {
      expect(parseExactSearchTerm("-banana").literal).toBe("-banana");
    });

    test("preserves wildcard syntax", () => {
      expect(parseWildcardSearchTerm("ban*").literal).toBe("ban*");
      expect(parseWildcardSearchTerm("-ban*").literal).toBe("-ban*");
    });
  });

  describe("cost", () => {
    test("costs more for a negated term than its positive form", () => {
      expect(parseExactSearchTerm("-banana").cost).toBeGreaterThan(parseExactSearchTerm("banana").cost);
    });
  });
});
