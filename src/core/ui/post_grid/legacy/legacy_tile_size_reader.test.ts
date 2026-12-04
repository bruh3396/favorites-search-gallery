import { describe, expect, test } from "vitest";
import { readLegacyTileSize } from "@/core/ui/post_grid/legacy/legacy_tile_size_reader";

const PORTRAIT = { width: 2_000, height: 4_000 };
const WIDE = { width: 4_000, height: 2_000 };
const UNKNOWN = { width: 0, height: 0 };

describe("readLegacyTileSize", () => {
  test.each([
    { layout: "column", size: PORTRAIT, expected: { width: 250, height: 500 } },
    { layout: "grid", size: PORTRAIT, expected: { width: 250, height: 500 } },
    { layout: "square", size: PORTRAIT, expected: { width: 250, height: 250 } },
    { layout: "row", size: WIDE, expected: { width: 500, height: 250 } }
  ] as const)("sizes a $layout tile in a 1000 px grid of 4 columns", ({ layout, size, expected }) => {
    expect(readLegacyTileSize({ layout, columnCount: 4, gridWidth: 1_000 }, size)).toEqual(expected);
  });

  test("treats an unknown size as a square", () => {
    expect(readLegacyTileSize({ layout: "row", columnCount: 2, gridWidth: 1_000 }, UNKNOWN)).toEqual({ width: 500, height: 500 });
  });

  test("gives no size for the native layout or an unmeasured grid", () => {
    expect(readLegacyTileSize({ layout: "native", columnCount: 4, gridWidth: 1_000 }, PORTRAIT)).toEqual({ width: 0, height: 0 });
    expect(readLegacyTileSize({ layout: "column", columnCount: 4, gridWidth: 0 }, PORTRAIT)).toEqual({ width: 0, height: 0 });
  });
});
