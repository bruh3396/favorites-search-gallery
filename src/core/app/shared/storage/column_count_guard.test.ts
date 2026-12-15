import { describe, expect, test } from "vitest";
import { createColumnCountGuard } from "@/core/app/shared/storage/column_count_guard";

describe("createColumnCountGuard", () => {
  test("accepts only whole counts within the range, its ends included", () => {
    const isColumnCount = createColumnCountGuard({ min: 2, max: 4 });

    expect([1, 2, 3, 4, 5, 2.5, "3", null].map(stored => isColumnCount(stored))).toEqual([false, true, true, true, false, false, false, false]);
  });
});
