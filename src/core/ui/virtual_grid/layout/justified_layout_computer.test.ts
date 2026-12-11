import { describe, expect, test } from "vitest";
import { GridLayout } from "@/core/ui/virtual_grid/layout/grid_layout";
import { computeJustifiedLayout } from "@/core/ui/virtual_grid/layout/justified_layout_computer";

const GRID_FRAME = { width: 300, columnCount: 3, gap: 0 };

function createAspectRatios(count: number): number[] {
  return Array.from({ length: count }, (_, index) => (100 + ((index * 37) % 120)) / (60 + ((index * 53) % 140)));
}

function readRowRights(gridLayout: GridLayout): number[] {
  const rowRights = new Map<number, number>();

  gridLayout.tops.forEach((top, index) => rowRights.set(top, Math.round(gridLayout.lefts[index] + gridLayout.widths[index])));
  return [...rowRights.values()];
}

describe("computeJustifiedLayout", () => {
  test("rows squares at the target height, a square's side at the column count", () => {
    const gridLayout = computeJustifiedLayout(Array.from({ length: 6 }, () => 1), GRID_FRAME);

    expect([[...gridLayout.tops], [...gridLayout.heights], gridLayout.height]).toEqual([
      [0, 0, 0, 100, 100, 100],
      [100, 100, 100, 100, 100, 100],
      200
    ]);
  });

  test("fills every row but the last to exactly the width", () => {
    const gridFrame = { width: 1_000, columnCount: 5, gap: 4 };
    const rowRights = readRowRights(computeJustifiedLayout(createAspectRatios(80), gridFrame));

    expect([rowRights.length > 2, rowRights.slice(0, -1).every(rowRight => rowRight === gridFrame.width)]).toEqual([true, true]);
  });

  test("keeps the last row at the target height without stretching it", () => {
    const gridLayout = computeJustifiedLayout(Array.from({ length: 4 }, () => 1), GRID_FRAME);

    expect([gridLayout.tops[3], gridLayout.heights[3], gridLayout.lefts[3] + gridLayout.widths[3]]).toEqual([100, 100, 100]);
  });

  test("ends a row where its height lands closest to the target", () => {
    const gridLayout = computeJustifiedLayout([1, 1, 1.2, 1], GRID_FRAME);

    expect([gridLayout.tops[2], Math.round(gridLayout.heights[0])]).toEqual([0, 94]);
  });

  test("never moves a cell to an earlier top than the cell before it", () => {
    const { tops } = computeJustifiedLayout(createAspectRatios(200), { width: 1_000, columnCount: 5, gap: 4 });

    expect(tops.every((top, index) => index === 0 || top >= tops[index - 1])).toBe(true);
  });

  test("gives a cell wide enough to fill the row a row of its own", () => {
    const gridLayout = computeJustifiedLayout([4, 1], GRID_FRAME);

    expect([gridLayout.tops[1], gridLayout.widths[0], gridLayout.heights[0]]).toEqual([75, 300, 75]);
  });

  test("reports the frame's gap as its row gap, even before the width is known", () => {
    const gridFrame = { width: 1_000, columnCount: 5, gap: 4 };
    const rowGaps = [computeJustifiedLayout([1], gridFrame).rowGap, computeJustifiedLayout([1], { ...gridFrame, width: 0 }).rowGap];

    expect(rowGaps).toEqual([4, 4]);
  });

  test("places no cell before the width is known", () => {
    const gridLayout = computeJustifiedLayout(createAspectRatios(3), { width: 0, columnCount: 3, gap: 0 });

    expect([[...gridLayout.widths], gridLayout.height]).toEqual([[0, 0, 0], 0]);
  });
});
