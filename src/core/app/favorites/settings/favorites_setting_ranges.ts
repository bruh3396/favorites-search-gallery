import { SteppedRange } from "@/core/utils/number/stepped_range";

export const FAVORITES_SETTING_RANGES = {
  columnCount: { min: 1, max: 8, step: 1 },
  pageSize: { min: 1, max: 1_000_000, step: 25 }
} as const satisfies Record<string, SteppedRange>;
