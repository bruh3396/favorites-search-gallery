import { describe, expect, test } from "vitest";
import { GridLayout } from "@/core/ui/virtual_grid/grid_layout";
import { Size } from "@/core/utils/geometry/size";
import { computeJustifiedLayout } from "@/core/ui/virtual_grid/justified_layout_computer";

const GRID_FRAME = { width: 300, columnCount: 3, gap: 0 };

function createSizes(count: number): Size[] {
  return Array.from({ length: count }, (_, index) => ({ width: 100 + ((index * 37) % 120), height: 60 + ((index * 53) % 140) }));
}

function readRowRights(gridLayout: GridLayout): number[] {
  const rowRights = new Map<number, number>();

  gridLayout.tops.forEach((top, index) => rowRights.set(top, Math.round(gridLayout.lefts[index] + gridLayout.widths[index])));
  return [...rowRights.values()];
}

describe("computeJustifiedLayout", () => {
  test("rows squares at the target height, a square's side at the column count", () => {
    const gridLayout = computeJustifiedLayout(Array.from({ length: 6 }, () => ({ width: 1, height: 1 })), GRID_FRAME);

    expect([[...gridLayout.tops], [...gridLayout.heights], gridLayout.height]).toEqual([
      [0, 0, 0, 100, 100, 100],
      [100, 100, 100, 100, 100, 100],
      200
    ]);
  });

  test("fills every row but the last to exactly the width", () => {
    const gridFrame = { width: 1_000, columnCount: 5, gap: 4 };
    const rowRights = readRowRights(computeJustifiedLayout(createSizes(80), gridFrame));

    expect([rowRights.length > 2, rowRights.slice(0, -1).every(rowRight => rowRight === gridFrame.width)]).toEqual([true, true]);
  });

  test("keeps the last row at the target height without stretching it", () => {
    const gridLayout = computeJustifiedLayout(Array.from({ length: 4 }, () => ({ width: 1, height: 1 })), GRID_FRAME);

    expect([gridLayout.tops[3], gridLayout.heights[3], gridLayout.lefts[3] + gridLayout.widths[3]]).toEqual([100, 100, 100]);
  });

  test("ends a row where its height lands closest to the target", () => {
    const sizes = [{ width: 1, height: 1 }, { width: 1, height: 1 }, { width: 1.2, height: 1 }, { width: 1, height: 1 }];
    const gridLayout = computeJustifiedLayout(sizes, GRID_FRAME);

    expect([gridLayout.tops[2], Math.round(gridLayout.heights[0])]).toEqual([0, 94]);
  });

  test("never moves a cell to an earlier top than the cell before it", () => {
    const { tops } = computeJustifiedLayout(createSizes(200), { width: 1_000, columnCount: 5, gap: 4 });

    expect(tops.every((top, index) => index === 0 || top >= tops[index - 1])).toBe(true);
  });

  test("gives a cell wide enough to fill the row a row of its own", () => {
    const gridLayout = computeJustifiedLayout([{ width: 4, height: 1 }, { width: 1, height: 1 }], GRID_FRAME);

    expect([gridLayout.tops[1], gridLayout.widths[0], gridLayout.heights[0]]).toEqual([75, 300, 75]);
  });

  test("places no cell before the width is known", () => {
    const gridLayout = computeJustifiedLayout(createSizes(3), { width: 0, columnCount: 3, gap: 0 });

    expect([[...gridLayout.widths], gridLayout.height]).toEqual([[0, 0, 0], 0]);
  });

  test("gives an unsized cell a square", () => {
    const gridLayout = computeJustifiedLayout([{ width: 0, height: 0 }], GRID_FRAME);

    expect([gridLayout.widths[0], gridLayout.heights[0]]).toEqual([100, 100]);
  });
});
