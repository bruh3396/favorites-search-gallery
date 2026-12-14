import { describe, expect, test } from "vitest";
import { readLabels } from "@/core/ui/settings/labels_reader";

describe("readLabels", () => {
  test("reads each member's label from its definition", () => {
    const definitions = { low: { label: "Low", columnCount: 4 }, high: { label: "High", columnCount: 2 } };

    expect(readLabels(definitions)).toEqual({ low: "Low", high: "High" });
  });
});
