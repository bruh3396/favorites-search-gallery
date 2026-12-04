import { describe, expect, test } from "vitest";
import { readAspectRatio } from "@/core/utils/geometry/aspect_ratio_reader";

describe("readAspectRatio", () => {
  test("divides width by height", () => {
    expect(readAspectRatio({ width: 300, height: 150 })).toBe(2);
  });

  test("reads an unsized cell as a square", () => {
    expect([readAspectRatio({ width: 0, height: 0 }), readAspectRatio({ width: 100, height: 0 })]).toEqual([1, 1]);
  });
});
