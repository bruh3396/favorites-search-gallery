export const GRID_LAYOUT_KINDS = ["row", "square", "column", "flow"] as const;

export type GridLayoutKind = (typeof GRID_LAYOUT_KINDS)[number];

export const GRID_LAYOUT_KIND_DEFINITIONS: Readonly<Record<GridLayoutKind, { readonly label: string }>> = {
  row: { label: "Row" },
  square: { label: "Square" },
  column: { label: "Column" },
  flow: { label: "Native" }
};
