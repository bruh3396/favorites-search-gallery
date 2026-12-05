import { GridLayoutKind } from "@/core/ui/post_grid/grid_layout_kind";

export const VIRTUALIZED_LAYOUT_KINDS = ["column", "row", "square"] as const satisfies readonly GridLayoutKind[];

export type VirtualizedLayoutKind = (typeof VIRTUALIZED_LAYOUT_KINDS)[number];
