import { NumberRange } from "@/core/utils/number/number_range";

export interface SteppedRange extends NumberRange {
  readonly step: number;
}
