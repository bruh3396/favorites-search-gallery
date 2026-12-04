import { GridLayoutKind } from "@/core/ui/post_grid/grid_layout_kind";
import { LegacyGridSizing } from "@/core/ui/post_grid/legacy/legacy_grid_sizing";

export const LegacyGridTilerClass = {
  column: "fsg-LegacyGridTiler-column"
} as const;

type Arranger = (grid: HTMLElement, tiles: readonly HTMLElement[], columnCount: number) => void;

const ARRANGERS: Record<GridLayoutKind, Arranger> = {
  row: appendInOrder,
  square: appendInOrder,
  grid: appendInOrder,
  column: dealIntoColumns,
  native: appendInOrder
};

export function tileLegacyGrid(
  grid: HTMLElement,
  tiles: readonly HTMLElement[],
  { layout, columnCount }: Pick<LegacyGridSizing, "layout" | "columnCount">
): void {
  grid.dataset.layout = layout;
  grid.style.setProperty("--fsg-LegacyGridTiler-columnCount", String(columnCount));
  ARRANGERS[layout](grid, tiles, columnCount);
}

function appendInOrder(grid: HTMLElement, tiles: readonly HTMLElement[]): void {
  grid.replaceChildren(...tiles);
}

function dealIntoColumns(grid: HTMLElement, tiles: readonly HTMLElement[], columnCount: number): void {
  const columns = Array.from({ length: columnCount }, () => {
    const column = grid.ownerDocument.createElement("div");

    column.className = LegacyGridTilerClass.column;
    return column;
  });

  tiles.forEach((tile, index) => columns[index % columnCount].append(tile));
  grid.replaceChildren(...columns);
}
