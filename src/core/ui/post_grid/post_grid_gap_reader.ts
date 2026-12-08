import { GridFrame } from "@/core/ui/virtual_grid/layout/grid_frame";

const MIN_GAP = 2;
const MAX_GAP = 6;
const GAP_FRACTION = 0.03;

export function readPostGridGap({ width, columnCount }: Pick<GridFrame, "width" | "columnCount">): number {
  return Math.min(MAX_GAP, Math.max(MIN_GAP, width / columnCount * GAP_FRACTION));
}
