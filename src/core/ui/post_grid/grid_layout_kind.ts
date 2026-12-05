export const GRID_LAYOUT_KINDS = ["row", "square", "column", "flow"] as const;

export type GridLayoutKind = (typeof GRID_LAYOUT_KINDS)[number];
