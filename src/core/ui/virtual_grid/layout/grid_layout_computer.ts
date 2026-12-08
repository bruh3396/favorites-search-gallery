import { GridFrame } from "@/core/ui/virtual_grid/layout/grid_frame";
import { GridLayout } from "@/core/ui/virtual_grid/layout/grid_layout";

export type GridLayoutComputer = (aspectRatios: readonly number[], gridFrame: GridFrame) => GridLayout;
