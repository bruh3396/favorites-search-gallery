import { describe, expect, test } from "vitest";
import { computeMosaicLayout } from "@/core/features/bulk_download/mosaic/mosaic_layout";

describe("computeMosaicLayout", () => {
  test("fits as many 3px cells with 1px gaps as the width allows", () => {
    expect(computeMosaicLayout(10, 39, 240).columnCount).toBe(10);
    expect(computeMosaicLayout(10, 42, 240).columnCount).toBe(10);
    expect(computeMosaicLayout(10, 43, 240).columnCount).toBe(11);
  });

  test("gives each item its own cell while the rows fit", () => {
    expect(computeMosaicLayout(25, 39, 240)).toMatchObject({ columnCount: 10, rowCount: 3, itemsPerCell: 1 });
  });

  test("lets one cell stand for several items once the rows would pass the height", () => {
    const mosaicLayout = computeMosaicLayout(1_201, 39, 239);

    expect(mosaicLayout).toMatchObject({ columnCount: 10, itemsPerCell: 3 });
    expect((mosaicLayout.rowCount * mosaicLayout.cellStep) - 1).toBeLessThanOrEqual(239);
  });

  test("keeps one column and one row when the space is too small for a cell", () => {
    expect(computeMosaicLayout(5, 0, 0)).toMatchObject({ columnCount: 1, rowCount: 1, itemsPerCell: 5 });
  });

  test("lays out no rows without items", () => {
    expect(computeMosaicLayout(0, 39, 240)).toMatchObject({ rowCount: 0, itemsPerCell: 1 });
  });
});
