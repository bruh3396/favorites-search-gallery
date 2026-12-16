import { SteppedRange } from "@/core/utils/number/stepped_range";

export const MOBILE_POST_LIST_SETTING_RANGES = {
  columnCount: { min: 2, max: 4, step: 1 }
} as const satisfies Record<string, SteppedRange>;
