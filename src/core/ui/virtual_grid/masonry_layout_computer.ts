import { GridFrame } from "@/core/ui/virtual_grid/grid_frame";
import { GridLayout } from "@/core/ui/virtual_grid/grid_layout";
import { Size } from "@/core/utils/geometry/size";
import { readAspectRatio } from "@/core/utils/geometry/aspect_ratio_reader";
import { readColumnWidth } from "@/core/ui/virtual_grid/column_width_reader";

export function computeMasonryLayout(sizes: readonly Size[], gridFrame: GridFrame): GridLayout {
  const { columnCount, gap } = gridFrame;
  const columnWidth = readColumnWidth(gridFrame);
  const columnBottoms = new Float64Array(columnCount);
  const lefts = new Float64Array(sizes.length);
  const tops = new Float64Array(sizes.length);
  const heights = new Float64Array(sizes.length);
  let height = 0;
  let tallestCellHeight = 0;

  for (let index = 0; index < sizes.length; index += 1) {
    const column = findShortestColumn(columnBottoms);
    const cellHeight = columnWidth / readAspectRatio(sizes[index]);

    lefts[index] = column * (columnWidth + gap);
    tops[index] = columnBottoms[column];
    heights[index] = cellHeight;
    columnBottoms[column] += cellHeight + gap;
    height = Math.max(height, tops[index] + cellHeight);
    tallestCellHeight = Math.max(tallestCellHeight, cellHeight);
  }
  return { lefts, tops, widths: new Float64Array(sizes.length).fill(columnWidth), heights, height, tallestCellHeight };
}

function findShortestColumn(columnBottoms: Float64Array): number {
  let shortestColumn = 0;

  for (let column = 1; column < columnBottoms.length; column += 1) {
    if (columnBottoms[column] < columnBottoms[shortestColumn]) {
      shortestColumn = column;
    }
  }
  return shortestColumn;
}
