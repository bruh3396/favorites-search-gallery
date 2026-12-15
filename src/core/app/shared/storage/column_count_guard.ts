import { Guard } from "@/core/utils/guard/guard";
import { SteppedRange } from "@/core/utils/number/stepped_range";

export function createColumnCountGuard({ min, max }: Pick<SteppedRange, "min" | "max">): Guard<number> {
  return (stored): stored is number => Number.isInteger(stored) && (stored as number) >= min && (stored as number) <= max;
}
