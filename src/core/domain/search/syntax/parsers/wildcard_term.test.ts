import { describe, expect, test } from "vitest";
import { isWildcardTerm } from "@/core/domain/search/syntax/parsers/wildcard_term";

describe("isWildcardTerm", () => {
  test("treats a term with an asterisk as a wildcard", () => {
    expect(isWildcardTerm("*a")).toBe(true);
    expect(isWildcardTerm("a*b")).toBe(true);
  });

  test("treats a plain term as no wildcard", () => {
    expect(isWildcardTerm("a")).toBe(false);
  });
});
