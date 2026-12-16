import { TILE_SIZES, TILE_SIZE_DEFINITIONS, readTileSize } from "@/core/app/favorites/mobile/settings/tile_size";
import { describe, expect, test } from "vitest";
import { MOBILE_FAVORITES_SETTING_RANGES } from "@/core/app/favorites/mobile/settings/mobile_favorites_setting_ranges";

describe("readTileSize", () => {
  test.each([
    { columnCount: 4, tileSize: "small" },
    { columnCount: 3, tileSize: "medium" },
    { columnCount: 2, tileSize: "large" }
  ])("reads $columnCount columns as $tileSize", ({ columnCount, tileSize }) => {
    expect(readTileSize(columnCount)).toBe(tileSize);
  });

  test("reads a column count no size has as medium", () => {
    expect(readTileSize(7)).toBe("medium");
  });
});

describe("TILE_SIZE_DEFINITIONS", () => {
  test("covers every column count mobile stores, one size each", () => {
    const { min, max } = MOBILE_FAVORITES_SETTING_RANGES.columnCount;

    expect(TILE_SIZES.map(tileSize => TILE_SIZE_DEFINITIONS[tileSize].columnCount).sort())
      .toEqual(Array.from({ length: max - min + 1 }, (_, index) => min + index));
  });
});
