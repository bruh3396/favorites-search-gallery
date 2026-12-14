export const TILE_SIZE_DEFINITIONS = {
  small: { label: "Small", columnCount: 4 },
  medium: { label: "Medium", columnCount: 3 },
  large: { label: "Large", columnCount: 2 }
} as const;

export type TileSize = keyof typeof TILE_SIZE_DEFINITIONS;

export const TILE_SIZES = Object.keys(TILE_SIZE_DEFINITIONS) as readonly TileSize[];

export function readTileSize(columnCount: number): TileSize {
  return TILE_SIZES.find(tileSize => TILE_SIZE_DEFINITIONS[tileSize].columnCount === columnCount) ?? "medium";
}
