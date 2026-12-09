import { SteppedRange } from "@/core/utils/number/stepped_range";

export const POST_LIST_SETTING_RANGES = {
  columnCount: { min: 1, max: 10, step: 1 }
} as const satisfies Record<string, SteppedRange>;
