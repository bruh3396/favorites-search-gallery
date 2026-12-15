import { GridFrame } from "@/core/ui/virtual_grid/layout/grid_frame";
import { GridLayout } from "@/core/ui/virtual_grid/layout/grid_layout";
import { GridLayoutComputer } from "@/core/ui/virtual_grid/layout/grid_layout_computer";

const SUBPIXEL_SLACK = 1;

export function computeBidirectionalLayout(
  computeLayout: GridLayoutComputer,
  aspectRatios: ArrayLike<number>,
  { gridFrame, originIndex }: { gridFrame: GridFrame; originIndex: number }
): GridLayout {
  if (originIndex <= 0) {
    return computeLayout(aspectRatios, gridFrame);
  }
  const aboveCount = Math.min(originIndex, aspectRatios.length);
  const aboveAspectRatios = new Float64Array(aboveCount);
  const belowAspectRatios = new Float64Array(aspectRatios.length - aboveCount);

  for (let index = 0; index < aspectRatios.length; index += 1) {
    if (index < aboveCount) {
      aboveAspectRatios[aboveCount - 1 - index] = aspectRatios[index];
    } else {
      belowAspectRatios[index - originIndex] = aspectRatios[index];
    }
  }
  const aboveGridLayout = computeLayout(aboveAspectRatios, gridFrame);
  const belowGridLayout = computeLayout(belowAspectRatios, gridFrame);
  const belowTop = aboveGridLayout.height + aboveGridLayout.rowGap;
  const lefts = new Float64Array(aspectRatios.length);
  const tops = new Float64Array(aspectRatios.length);
  const widths = new Float64Array(aspectRatios.length);
  const heights = new Float64Array(aspectRatios.length);
  let aboveWidth = 0;

  for (let reversedIndex = 0; reversedIndex < originIndex; reversedIndex += 1) {
    aboveWidth = Math.max(aboveWidth, aboveGridLayout.lefts[reversedIndex] + aboveGridLayout.widths[reversedIndex]);
  }

  for (let index = 0; index < originIndex; index += 1) {
    const reversedIndex = originIndex - 1 - index;

    widths[index] = aboveGridLayout.widths[reversedIndex];
    heights[index] = aboveGridLayout.heights[reversedIndex];
    lefts[index] = aboveWidth - aboveGridLayout.lefts[reversedIndex] - widths[index];
    tops[index] = Math.max(0, aboveGridLayout.height - aboveGridLayout.tops[reversedIndex] - heights[index]);
  }
  alignTopRowLeft({ lefts, tops, heights }, originIndex);

  for (let index = originIndex; index < aspectRatios.length; index += 1) {
    const belowIndex = index - originIndex;

    lefts[index] = belowGridLayout.lefts[belowIndex];
    tops[index] = belowGridLayout.tops[belowIndex] + belowTop;
    widths[index] = belowGridLayout.widths[belowIndex];
    heights[index] = belowGridLayout.heights[belowIndex];
  }
  return {
    lefts, tops, widths, heights,
    height: aspectRatios.length > originIndex ? belowTop + belowGridLayout.height : aboveGridLayout.height,
    tallestCellHeight: Math.max(aboveGridLayout.tallestCellHeight, belowGridLayout.tallestCellHeight),
    rowGap: belowGridLayout.rowGap
  };
}

function alignTopRowLeft({ lefts, tops, heights }: Pick<GridLayout, "lefts" | "tops" | "heights">, cellCount: number): void {
  let rowBottom = 0;
  let rowLeft = Number.POSITIVE_INFINITY;

  for (let index = 0; index < cellCount; index += 1) {
    if (tops[index] < SUBPIXEL_SLACK) {
      rowBottom = Math.max(rowBottom, tops[index] + heights[index]);
      rowLeft = Math.min(rowLeft, lefts[index]);
    }
  }

  for (let index = 0; index < cellCount; index += 1) {
    if (tops[index] >= SUBPIXEL_SLACK && tops[index] < rowBottom - SUBPIXEL_SLACK) {
      return;
    }
  }

  for (let index = 0; index < cellCount; index += 1) {
    if (tops[index] < SUBPIXEL_SLACK) {
      lefts[index] -= rowLeft;
    }
  }
}
