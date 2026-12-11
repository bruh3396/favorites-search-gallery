import { describe, expect, test } from "vitest";
import { computeSquareLayout } from "@/core/ui/virtual_grid/layout/square_layout_computer";

describe("computeSquareLayout", () => {
  test("rows equal squares across the columns, whatever each aspect ratio is", () => {
    const gridLayout = computeSquareLayout([1 / 3, 3, 1], { width: 210, columnCount: 2, gap: 10 });

    expect([[...gridLayout.lefts], [...gridLayout.tops], [...gridLayout.widths], [...gridLayout.heights], gridLayout.height]).toEqual([
      [0, 110, 0],
      [0, 0, 110],
      [100, 100, 100],
      [100, 100, 100],
      210
    ]);
  });

  test("reports the frame's gap as its row gap", () => {
    expect(computeSquareLayout([1], { width: 210, columnCount: 2, gap: 10 }).rowGap).toBe(10);
  });

  test("returns an empty layout without cells", () => {
    const gridLayout = computeSquareLayout([], { width: 210, columnCount: 2, gap: 10 });

    expect([gridLayout.tops.length, gridLayout.height, gridLayout.tallestCellHeight]).toEqual([0, 0, 0]);
  });
});
