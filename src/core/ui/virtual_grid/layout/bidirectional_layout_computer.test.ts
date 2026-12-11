import { describe, expect, test } from "vitest";
import { GridLayout } from "@/core/ui/virtual_grid/layout/grid_layout";
import { computeBidirectionalLayout } from "@/core/ui/virtual_grid/layout/bidirectional_layout_computer";
import { computeSquareLayout } from "@/core/ui/virtual_grid/layout/square_layout_computer";

const GRID_FRAME = { width: 210, columnCount: 2, gap: 10 };

function readCells(gridLayout: GridLayout): number[][] {
  return [[...gridLayout.lefts], [...gridLayout.tops], [...gridLayout.widths], [...gridLayout.heights]];
}

describe("computeBidirectionalLayout", () => {
  test("lays out normally without values before the origin", () => {
    const gridLayout = computeBidirectionalLayout(computeSquareLayout, [1, 1, 1], { gridFrame: GRID_FRAME, originIndex: 0 });

    expect(readCells(gridLayout)).toEqual(readCells(computeSquareLayout([1, 1, 1], GRID_FRAME)));
  });

  test("lays out the values before the origin upward, keeping reading order and left-aligning a short top row", () => {
    const gridLayout = computeBidirectionalLayout(computeSquareLayout, [1, 1, 1, 1, 1], { gridFrame: GRID_FRAME, originIndex: 3 });

    expect([[...gridLayout.lefts], [...gridLayout.tops], gridLayout.height, gridLayout.rowGap]).toEqual([
      [0, 0, 110, 0, 110],
      [0, 110, 110, 220, 220],
      320,
      10
    ]);
  });

  test("lays out the values from the origin the same way whatever is added before it", () => {
    const shownGridLayout = computeBidirectionalLayout(computeSquareLayout, [1, 2, 0.5], { gridFrame: GRID_FRAME, originIndex: 1 });
    const gridLayout = computeBidirectionalLayout(computeSquareLayout, [1, 1, 1, 2, 0.5], { gridFrame: GRID_FRAME, originIndex: 3 });
    const shownOffset = shownGridLayout.tops[1];
    const offset = gridLayout.tops[3];

    expect([...gridLayout.tops.slice(3)].map(top => top - offset)).toEqual([...shownGridLayout.tops.slice(1)].map(top => top - shownOffset));
  });

  test("leaves a top row alone when another cell starts beside it, as in a column layout", () => {
    const columnGridLayout: GridLayout = {
      lefts: Float64Array.from([0, 110]), tops: Float64Array.from([0, 0]),
      widths: Float64Array.from([100, 100]), heights: Float64Array.from([100, 50]),
      height: 100, tallestCellHeight: 100, rowGap: 10
    };
    const emptyGridLayout: GridLayout = {
      lefts: new Float64Array(), tops: new Float64Array(), widths: new Float64Array(), heights: new Float64Array(),
      height: 0, tallestCellHeight: 0, rowGap: 10
    };
    const computeColumnLayout = (aspectRatios: readonly number[]): GridLayout => (aspectRatios.length > 0 ? columnGridLayout : emptyGridLayout);
    const gridLayout = computeBidirectionalLayout(computeColumnLayout, [1, 1], { gridFrame: GRID_FRAME, originIndex: 2 });

    expect([[...gridLayout.lefts], [...gridLayout.tops], gridLayout.height]).toEqual([[0, 110], [50, 0], 100]);
  });
});
