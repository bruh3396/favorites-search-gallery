import { Icon } from "@/core/ui/components/shared/icon/icon";

export const GRID_LAYOUT_KINDS = ["column", "row", "square", "flow"] as const;

export type GridLayoutKind = (typeof GRID_LAYOUT_KINDS)[number];

export const GRID_LAYOUT_KIND_DEFINITIONS: Readonly<Record<GridLayoutKind, { readonly label: string; readonly icon: Icon }>> = {
  column: { label: "Column", icon: "layoutColumn" },
  row: { label: "Row", icon: "layoutRow" },
  square: { label: "Square", icon: "layoutSquare" },
  flow: { label: "Native", icon: "layoutFlow" }
};
