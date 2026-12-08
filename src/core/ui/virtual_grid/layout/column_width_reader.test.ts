import { describe, expect, test } from "vitest";
import { readColumnWidth } from "@/core/ui/virtual_grid/layout/column_width_reader";

describe("readColumnWidth", () => {
  test("splits the width between the gaps", () => {
    expect(readColumnWidth({ width: 210, columnCount: 2, gap: 10 })).toBe(100);
  });

  test("clamps the width at 0 when the gaps outgrow it", () => {
    expect(readColumnWidth({ width: 10, columnCount: 4, gap: 10 })).toBe(0);
  });
});
