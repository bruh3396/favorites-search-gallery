import { describe, expect, test } from "vitest";
import { computeMasonryLayout } from "@/core/ui/virtual_grid/layout/masonry_layout_computer";

const GRID_FRAME = { width: 210, columnCount: 2, gap: 10 };

function createAspectRatios(count: number): number[] {
  return Array.from({ length: count }, (_, index) => (100 + ((index * 37) % 90)) / (60 + ((index * 53) % 140)));
}

describe("computeMasonryLayout", () => {
  test("puts each cell in the shortest column, leftmost on a tie", () => {
    const gridLayout = computeMasonryLayout([1, 0.5, 1, 1], GRID_FRAME);

    expect([[...gridLayout.lefts], [...gridLayout.tops], [...gridLayout.heights], gridLayout.height]).toEqual([
      [0, 110, 0, 110],
      [0, 0, 110, 210],
      [100, 200, 100, 100],
      310
    ]);
  });

  test("never moves a cell to an earlier top than the cell before it", () => {
    const { tops } = computeMasonryLayout(createAspectRatios(200), { width: 1_000, columnCount: 5, gap: 4 });

    expect(tops.every((top, index) => index === 0 || top >= tops[index - 1])).toBe(true);
  });

  test("keeps every placed cell where it was when more are appended", () => {
    const aspectRatios = createAspectRatios(60);
    const placedGridLayout = computeMasonryLayout(aspectRatios.slice(0, 40), GRID_FRAME);
    const appendedGridLayout = computeMasonryLayout(aspectRatios, GRID_FRAME);

    expect([[...appendedGridLayout.lefts.slice(0, 40)], [...appendedGridLayout.tops.slice(0, 40)]])
      .toEqual([[...placedGridLayout.lefts], [...placedGridLayout.tops]]);
  });

  test("reports the frame's gap as its row gap", () => {
    expect(computeMasonryLayout([1], GRID_FRAME).rowGap).toBe(10);
  });

  test("returns an empty layout without cells", () => {
    const gridLayout = computeMasonryLayout([], GRID_FRAME);

    expect([gridLayout.tops.length, gridLayout.height, gridLayout.tallestCellHeight]).toEqual([0, 0, 0]);
  });
});
