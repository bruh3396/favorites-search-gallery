import { describe, expect, test } from "vitest";
import { computeSquareLayout } from "@/core/ui/virtual_grid/square_layout_computer";

describe("computeSquareLayout", () => {
  test("rows equal squares across the columns, whatever each size is", () => {
    const gridLayout = computeSquareLayout([
      { width: 1, height: 3 },
      { width: 3, height: 1 },
      { width: 0, height: 0 }
    ], { width: 210, columnCount: 2, gap: 10 });

    expect([[...gridLayout.lefts], [...gridLayout.tops], [...gridLayout.widths], [...gridLayout.heights], gridLayout.height]).toEqual([
      [0, 110, 0],
      [0, 0, 110],
      [100, 100, 100],
      [100, 100, 100],
      210
    ]);
  });

  test("returns an empty layout without cells", () => {
    const gridLayout = computeSquareLayout([], { width: 210, columnCount: 2, gap: 10 });

    expect([gridLayout.tops.length, gridLayout.height, gridLayout.tallestCellHeight]).toEqual([0, 0, 0]);
  });
});
