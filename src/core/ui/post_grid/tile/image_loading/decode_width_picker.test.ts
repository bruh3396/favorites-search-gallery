import { describe, expect, test } from "vitest";
import { Size } from "@/core/utils/geometry/size";
import { pickDecodeWidth } from "@/core/ui/post_grid/tile/image_loading/decode_width_picker";

const LARGE = { width: 4_000, height: 4_000 };

function pickAt(tileWidth: number, { pixelRatio = 1, size = LARGE, oversample = 1 }: { pixelRatio?: number; size?: Size; oversample?: number } = {}): number {
  return pickDecodeWidth({ tileWidth, pixelRatio, size, oversample });
}

describe("pickDecodeWidth", () => {
  test("rounds the shown width up to the next listed width", () => {
    expect(pickAt(513)).toBe(768);
  });

  test("keeps a width that is already listed", () => {
    expect(pickAt(768)).toBe(768);
  });

  test("measures the tile in device pixels", () => {
    expect(pickAt(300, { pixelRatio: 2 })).toBe(768);
  });

  test("rounds device pixels before picking, so a fractional width at a listed width keeps it", () => {
    expect(pickAt(256.2)).toBe(256);
  });

  test("scales the shown width by the oversample before picking", () => {
    expect(pickAt(512, { oversample: 2 })).toBe(1_024);
  });

  test("returns zero for a tile no wider than 100 px", () => {
    expect(pickAt(100)).toBe(0);
  });

  test("decodes a tile just wider than 100 px", () => {
    expect(pickAt(101)).toBe(256);
  });

  test("caps at the original's width", () => {
    expect(pickAt(1_000, { size: { width: 600, height: 900 } })).toBe(600);
  });

  test("caps at 3072 px", () => {
    expect(pickAt(3_840, { size: { width: 8_000, height: 8_000 } })).toBe(3_072);
  });

  test("caps an unknown size only at the maximum", () => {
    expect(pickAt(500, { size: { width: 0, height: 0 } })).toBe(512);
  });
});
