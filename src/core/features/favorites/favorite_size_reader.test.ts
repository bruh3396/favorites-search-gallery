import { describe, expect, test } from "vitest";
import { readFavoriteSize } from "@/core/features/favorites/favorite_size_reader";

describe("readFavoriteSize", () => {
  test("reads the favorite's width and height metrics", () => {
    const metrics: Record<string, number> = { width: 640, height: 480 };

    expect(readFavoriteSize({ getMetric: metric => metrics[metric] })).toEqual({ width: 640, height: 480 });
  });
});
