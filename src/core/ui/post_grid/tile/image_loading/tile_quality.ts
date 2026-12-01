export const TILE_QUALITIES = ["low", "medium", "high"] as const;

export type TileQuality = (typeof TILE_QUALITIES)[number];
