import { GridLayoutKind } from "@/core/ui/post_grid/grid_layout_kind";

export interface LegacyGridSizing {
  readonly layout: GridLayoutKind;
  readonly columnCount: number;
  readonly gridWidth: number;
}
