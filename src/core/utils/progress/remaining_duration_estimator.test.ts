import { describe, expect, test } from "vitest";
import { estimateRemainingDuration } from "@/core/utils/progress/remaining_duration_estimator";

describe("estimateRemainingDuration", () => {
  test("projects the pace so far onto what is left", () => {
    expect(estimateRemainingDuration(10_000, 10, 90)).toBe(90_000);
  });

  test("estimates nothing left once everything has settled", () => {
    expect(estimateRemainingDuration(10_000, 100, 0)).toBe(0);
  });

  test("gives no finite estimate before anything has settled", () => {
    expect(estimateRemainingDuration(10_000, 0, 100)).toBe(Infinity);
  });
});
