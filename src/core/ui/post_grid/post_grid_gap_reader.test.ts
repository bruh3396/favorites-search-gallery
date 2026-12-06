import { describe, expect, test } from "vitest";
import { readPostGridGap } from "@/core/ui/post_grid/post_grid_gap_reader";

describe("readPostGridGap", () => {
  test("spaces tiles by 3% of a column", () => {
    expect(readPostGridGap({ width: 400, columnCount: 2 })).toBe(6);
  });

  test("keeps the gap between 2 and 6 px", () => {
    expect([readPostGridGap({ width: 2_000, columnCount: 2 }), readPostGridGap({ width: 100, columnCount: 4 })]).toEqual([6, 2]);
  });
});
