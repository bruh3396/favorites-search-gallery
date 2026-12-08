import { describe, expect, test } from "vitest";
import { describeTimeLeft } from "@/core/features/bulk_download/view/time_left_describer";

describe("describeTimeLeft", () => {
  test.each([
    [null, "…"],
    [400, "~1s"],
    [40_000, "~40s"],
    [6 * 60_000, "~6m"],
    [2 * 3_600_000, "~2h"]
  ])("describes %s as %s", (timeLeft, description) => {
    expect(describeTimeLeft(timeLeft)).toBe(description);
  });
});
