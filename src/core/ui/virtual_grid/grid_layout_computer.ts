import { GridFrame } from "@/core/ui/virtual_grid/grid_frame";
import { GridLayout } from "@/core/ui/virtual_grid/grid_layout";
import { Size } from "@/core/utils/geometry/size";

export type GridLayoutComputer = (sizes: readonly Size[], gridFrame: GridFrame) => GridLayout;
