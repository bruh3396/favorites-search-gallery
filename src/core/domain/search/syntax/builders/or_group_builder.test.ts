import { describe, expect, test } from "vitest";
import { buildOrGroup } from "@/core/domain/search/syntax/builders/or_group_builder";

describe("buildOrGroup", () => {
  test("builds nothing from no terms", () => {
    expect(buildOrGroup([])).toBe("");
  });

  test("leaves one term bare", () => {
    expect(buildOrGroup(["a"])).toBe("a");
  });

  test("groups several terms as alternatives", () => {
    expect(buildOrGroup(["a", "b*", "c"])).toBe("( a ~ b* ~ c )");
  });
});
