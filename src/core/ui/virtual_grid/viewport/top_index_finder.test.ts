import { describe, expect, test } from "vitest";
import { computeSquareLayout } from "@/core/ui/virtual_grid/layout/square_layout_computer";
import { findTopIndex } from "@/core/ui/virtual_grid/viewport/top_index_finder";

const GRID_LAYOUT = computeSquareLayout(Array.from({ length: 10 }, () => 1), { width: 210, columnCount: 2, gap: 10 });

describe("findTopIndex", () => {
  test("finds the first cell crossing the line", () => {
    expect(findTopIndex(GRID_LAYOUT, 150)).toBe(2);
  });

  test("finds the first cell at the top of the grid", () => {
    expect(findTopIndex(GRID_LAYOUT, 0)).toBe(0);
  });

  test("skips a row that ends above the line, in the gap before the next", () => {
    expect(findTopIndex(GRID_LAYOUT, 105)).toBe(2);
  });

  test("stops at the last cell when the line is past the bottom", () => {
    expect(findTopIndex(GRID_LAYOUT, 900)).toBe(9);
  });

  test("returns the first index without cells", () => {
    expect(findTopIndex(computeSquareLayout([], { width: 210, columnCount: 2, gap: 10 }), 0)).toBe(0);
  });
});
