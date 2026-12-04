import { describe, expect, test } from "vitest";
import { readObjectFit } from "@/core/ui/post_grid/object_fit_reader";

describe("readObjectFit", () => {
  test("crops to cover a square tile", () => {
    expect(readObjectFit("square")).toBe("cover");
  });

  test("fits every other layout whole", () => {
    expect((["column", "row", "grid", "native"] as const).map(readObjectFit)).toEqual(["contain", "contain", "contain", "contain"]);
  });
});
