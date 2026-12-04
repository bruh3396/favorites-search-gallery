export const GRID_LAYOUT_KINDS = ["row", "square", "grid", "column", "native"] as const;

export type GridLayoutKind = (typeof GRID_LAYOUT_KINDS)[number];
