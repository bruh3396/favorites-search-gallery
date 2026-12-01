import { describe, expect, test } from "vitest";
import { containSize } from "@/core/utils/geometry/contain_size";

describe("containSize", () => {
  test("shrinks to fit the box, keeping the aspect ratio", () => {
    expect(containSize({ width: 4_000, height: 2_000 }, { width: 1_000, height: 1_000 })).toEqual({ width: 1_000, height: 500 });
  });

  test("fits the tighter side", () => {
    expect(containSize({ width: 1_000, height: 2_000 }, { width: 1_000, height: 1_000 })).toEqual({ width: 500, height: 1_000 });
  });

  test("never enlarges", () => {
    expect(containSize({ width: 300, height: 200 }, { width: 1_000, height: 1_000 })).toEqual({ width: 300, height: 200 });
  });

  test("rounds to whole pixels, at least one", () => {
    expect(containSize({ width: 3, height: 10_000 }, { width: 100, height: 100 })).toEqual({ width: 1, height: 100 });
  });
});
