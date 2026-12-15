import { describe, expect, test } from "vitest";
import { SQUARE_ASPECT_RATIO } from "@/core/utils/geometry/square_aspect_ratio";
import { readFavoriteAspectRatios } from "@/core/features/favorites/favorite_aspect_ratios_reader";

describe("readFavoriteAspectRatios", () => {
  test("reads each favorite's aspect ratio in order", () => {
    expect([...readFavoriteAspectRatios([{ aspectRatio: 1.5 }, { aspectRatio: 0.5 }])]).toEqual([1.5, 0.5]);
  });

  test("reads an unknown aspect ratio as square", () => {
    expect([...readFavoriteAspectRatios([{ aspectRatio: undefined }])]).toEqual([SQUARE_ASPECT_RATIO]);
  });

  test("reads no favorites as no aspect ratios", () => {
    expect(readFavoriteAspectRatios([])).toHaveLength(0);
  });
});
