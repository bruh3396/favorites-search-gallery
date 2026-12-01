export const TILE_HEART_VISIBILITIES = ["off", "hover", "always"] as const;

export type TileHeartVisibility = (typeof TILE_HEART_VISIBILITIES)[number];
