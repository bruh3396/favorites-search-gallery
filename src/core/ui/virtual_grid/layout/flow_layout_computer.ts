import { GridFrame } from "@/core/ui/virtual_grid/layout/grid_frame";
import { GridLayout } from "@/core/ui/virtual_grid/layout/grid_layout";

export interface FlowLayoutConfiguration {
  readonly cellSide: number;
  readonly columnGap: number;
  readonly rowGap: number;
}

export function computeFlowLayout(
  aspectRatios: readonly number[],
  { width }: Pick<GridFrame, "width">,
  { cellSide, columnGap, rowGap }: FlowLayoutConfiguration
): GridLayout {
  const lefts = new Float64Array(aspectRatios.length);
  const tops = new Float64Array(aspectRatios.length);
  const widths = new Float64Array(aspectRatios.length);
  const heights = new Float64Array(aspectRatios.length);
  const shownCellSide = width > 0 ? Math.min(cellSide, width) : cellSide;
  const columnCount = Math.max(1, Math.floor((width + columnGap) / (shownCellSide + columnGap)));

  for (let index = 0; index < aspectRatios.length; index += 1) {
    lefts[index] = (index % columnCount) * (shownCellSide + columnGap);
    tops[index] = Math.floor(index / columnCount) * (shownCellSide + rowGap);
    widths[index] = shownCellSide;
    heights[index] = shownCellSide;
  }
  const rowCount = Math.ceil(aspectRatios.length / columnCount);
  const height = rowCount === 0 ? 0 : (rowCount * (shownCellSide + rowGap)) - rowGap;
  return { lefts, tops, widths, heights, height, tallestCellHeight: aspectRatios.length === 0 ? 0 : shownCellSide, rowGap };
}
