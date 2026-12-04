import { describe, expect, test } from "vitest";
import { computeSquareLayout } from "@/core/ui/virtual_grid/square_layout_computer";
import { findVisibleRange } from "@/core/ui/virtual_grid/visible_range_finder";

const GRID_LAYOUT = computeSquareLayout(Array.from({ length: 10 }, () => ({ width: 1, height: 1 })), { width: 210, columnCount: 2, gap: 10 });

describe("findVisibleRange", () => {
  test("covers every cell that crosses the band", () => {
    expect(findVisibleRange(GRID_LAYOUT, 150, 250)).toEqual({ start: 2, end: 6 });
  });

  test("starts at the first cell when the band begins at the top", () => {
    expect(findVisibleRange(GRID_LAYOUT, 0, 50)).toEqual({ start: 0, end: 2 });
  });

  test("ends past the last cell when the band runs off the bottom", () => {
    expect(findVisibleRange(GRID_LAYOUT, 500, 900)).toEqual({ start: 8, end: 10 });
  });

  test("returns an empty range without cells", () => {
    expect(findVisibleRange(computeSquareLayout([], { width: 210, columnCount: 2, gap: 10 }), 0, 100)).toEqual({ start: 0, end: 0 });
  });
});
