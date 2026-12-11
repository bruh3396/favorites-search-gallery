import { describe, expect, test } from "vitest";
import { computeFlowLayout } from "@/core/ui/virtual_grid/layout/flow_layout_computer";

const FLOW_LAYOUT_CONFIGURATION = { cellSide: 100, columnGap: 10, rowGap: 20 };

function createAspectRatios(count: number): number[] {
  return Array.from({ length: count }, (_, index) => (50 + (index * 30)) / 80);
}

describe("computeFlowLayout", () => {
  test("fits as many fixed cells per row as the width holds", () => {
    const gridLayout = computeFlowLayout(createAspectRatios(4), { width: 330 }, FLOW_LAYOUT_CONFIGURATION);

    expect([[...gridLayout.lefts], [...gridLayout.widths], [...gridLayout.heights]]).toEqual([
      [0, 110, 220, 0],
      [100, 100, 100, 100],
      [100, 100, 100, 100]
    ]);
  });

  test("spaces rows by the cell side plus the row gap, without a gap after the last row", () => {
    const gridLayout = computeFlowLayout(createAspectRatios(5), { width: 210 }, FLOW_LAYOUT_CONFIGURATION);

    expect([[...gridLayout.tops], gridLayout.height]).toEqual([[0, 0, 120, 120, 240], 340]);
  });

  test("reports its own row gap, not the frame's", () => {
    expect(computeFlowLayout(createAspectRatios(2), { width: 210 }, FLOW_LAYOUT_CONFIGURATION).rowGap).toBe(20);
  });

  test("shrinks the cell to the width when one cell doesn't fit", () => {
    const gridLayout = computeFlowLayout(createAspectRatios(2), { width: 60 }, FLOW_LAYOUT_CONFIGURATION);

    expect([[...gridLayout.lefts], [...gridLayout.tops], [...gridLayout.widths]]).toEqual([[0, 0], [0, 80], [60, 60]]);
  });

  test("keeps the full cell side before the width is known", () => {
    expect(computeFlowLayout(createAspectRatios(1), { width: 0 }, FLOW_LAYOUT_CONFIGURATION).widths[0]).toBe(100);
  });

  test("returns an empty layout without cells", () => {
    const gridLayout = computeFlowLayout([], { width: 330 }, FLOW_LAYOUT_CONFIGURATION);

    expect([gridLayout.tops.length, gridLayout.height, gridLayout.tallestCellHeight]).toEqual([0, 0, 0]);
  });
});
