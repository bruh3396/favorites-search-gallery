import { GridFrame } from "@/core/ui/virtual_grid/layout/grid_frame";

export function readColumnWidth({ width, columnCount, gap }: GridFrame): number {
  return Math.max(0, (width - (gap * (columnCount - 1))) / columnCount);
}
