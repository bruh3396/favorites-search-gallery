import { FlowLayoutConfiguration, computeFlowLayout } from "@/core/ui/virtual_grid/layout/flow_layout_computer";
import { GridLayoutComputer } from "@/core/ui/virtual_grid/layout/grid_layout_computer";
import { GridLayoutKind } from "@/core/ui/post_grid/grid_layout_kind";
import { computeJustifiedLayout } from "@/core/ui/virtual_grid/layout/justified_layout_computer";
import { computeMasonryLayout } from "@/core/ui/virtual_grid/layout/masonry_layout_computer";
import { computeSquareLayout } from "@/core/ui/virtual_grid/layout/square_layout_computer";

const SITE_THUMB_FLOW_LAYOUT: FlowLayoutConfiguration = { cellSide: 200, columnGap: 10, rowGap: 51 };

export const POST_GRID_LAYOUT_COMPUTERS = {
  column: computeMasonryLayout,
  row: computeJustifiedLayout,
  square: computeSquareLayout,
  flow: (aspectRatios, gridFrame) => computeFlowLayout(aspectRatios, gridFrame, SITE_THUMB_FLOW_LAYOUT)
} as const satisfies Record<GridLayoutKind, GridLayoutComputer>;
