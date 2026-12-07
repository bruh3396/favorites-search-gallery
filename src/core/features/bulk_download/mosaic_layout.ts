const CELL_SIZE = 3;
const CELL_GAP = 1;
const CELL_STEP = CELL_SIZE + CELL_GAP;

export interface MosaicLayout {
  readonly columnCount: number;
  readonly rowCount: number;
  readonly itemsPerCell: number;
  readonly cellSize: number;
  readonly cellStep: number;
}

export function computeMosaicLayout(itemCount: number, width: number, maxHeight: number): MosaicLayout {
  const columnCount = Math.max(1, Math.floor((width + CELL_GAP) / CELL_STEP));
  const maxRowCount = Math.max(1, Math.floor((maxHeight + CELL_GAP) / CELL_STEP));
  const itemsPerCell = Math.max(1, Math.ceil(itemCount / (columnCount * maxRowCount)));
  const rowCount = Math.ceil(Math.ceil(itemCount / itemsPerCell) / columnCount);
  return { columnCount, rowCount, itemsPerCell, cellSize: CELL_SIZE, cellStep: CELL_STEP };
}
