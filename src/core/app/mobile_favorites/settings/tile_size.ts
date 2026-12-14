export const TILE_SIZES = ["small", "medium", "large"] as const;

export type TileSize = (typeof TILE_SIZES)[number];

export const TILE_SIZE_DEFINITIONS: Readonly<Record<TileSize, { readonly label: string; readonly columnCount: number }>> = {
  small: { label: "Small", columnCount: 4 },
  medium: { label: "Medium", columnCount: 3 },
  large: { label: "Large", columnCount: 2 }
};

export function readTileSize(columnCount: number): TileSize {
  return TILE_SIZES.find(tileSize => TILE_SIZE_DEFINITIONS[tileSize].columnCount === columnCount) ?? "medium";
}
