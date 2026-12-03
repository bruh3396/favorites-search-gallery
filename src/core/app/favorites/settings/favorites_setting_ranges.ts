import { SteppedRange } from "@/core/utils/number/stepped_range";

export const FAVORITES_SETTING_RANGES = {
  columnCount: { min: 1, max: 16, step: 1 },
  pageSize: { min: 1, max: 5_000, step: 25 }
} as const satisfies Record<string, SteppedRange>;
