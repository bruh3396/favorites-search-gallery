import { describe, expect, test } from "vitest";
import { pluck } from "@/core/utils/collection/record_utilities";

describe("pluck", () => {
  test("reads the named field from each entry, keeping its key", () => {
    const record = { low: { label: "Low", columnCount: 4 }, high: { label: "High", columnCount: 2 } };

    expect([pluck(record, "label"), pluck(record, "columnCount")]).toEqual([{ low: "Low", high: "High" }, { low: 4, high: 2 }]);
  });
});
