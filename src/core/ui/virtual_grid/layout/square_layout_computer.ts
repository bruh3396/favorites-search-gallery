import { GridFrame } from "@/core/ui/virtual_grid/layout/grid_frame";
import { GridLayout } from "@/core/ui/virtual_grid/layout/grid_layout";
import { readColumnWidth } from "@/core/ui/virtual_grid/layout/column_width_reader";

export function computeSquareLayout(aspectRatios: readonly number[], gridFrame: GridFrame): GridLayout {
  const { columnCount, gap } = gridFrame;
  const side = readColumnWidth(gridFrame);
  const lefts = new Float64Array(aspectRatios.length);
  const tops = new Float64Array(aspectRatios.length);
  const rowCount = Math.ceil(aspectRatios.length / columnCount);

  for (let index = 0; index < aspectRatios.length; index += 1) {
    lefts[index] = (index % columnCount) * (side + gap);
    tops[index] = Math.floor(index / columnCount) * (side + gap);
  }
  return {
    lefts,
    tops,
    widths: new Float64Array(aspectRatios.length).fill(side),
    heights: new Float64Array(aspectRatios.length).fill(side),
    height: rowCount === 0 ? 0 : (rowCount * side) + ((rowCount - 1) * gap),
    tallestCellHeight: rowCount === 0 ? 0 : side,
    rowGap: gap
  };
}
