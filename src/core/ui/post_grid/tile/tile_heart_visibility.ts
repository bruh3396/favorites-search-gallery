export const TILE_HEART_VISIBILITY_DEFINITIONS = {
  off: { label: "Off" },
  hover: { label: "Hover" },
  always: { label: "Always" }
} as const;

export type TileHeartVisibility = keyof typeof TILE_HEART_VISIBILITY_DEFINITIONS;

export const TILE_HEART_VISIBILITIES = Object.keys(TILE_HEART_VISIBILITY_DEFINITIONS) as readonly TileHeartVisibility[];
