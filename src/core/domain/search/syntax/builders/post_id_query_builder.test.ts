import { describe, expect, test } from "vitest";
import { buildPostIdQuery } from "@/core/domain/search/syntax/builders/post_id_query_builder";

describe("buildPostIdQuery", () => {
  test("builds nothing from no post ids", () => {
    expect(buildPostIdQuery([])).toBe("");
  });

  test("matches one post by id alone", () => {
    expect(buildPostIdQuery(["123"])).toBe("id:123");
  });

  test("matches several posts as alternatives", () => {
    expect(buildPostIdQuery(["1", "22", "333"])).toBe("( id:1 ~ id:22 ~ id:333 )");
  });
});
