export const TILE_HEART_VISIBILITIES = ["off", "hover", "always"] as const;

export type TileHeartVisibility = (typeof TILE_HEART_VISIBILITIES)[number];

export const TILE_HEART_VISIBILITY_DEFINITIONS: Readonly<Record<TileHeartVisibility, { readonly label: string }>> = {
  off: { label: "Off" },
  hover: { label: "Hover" },
  always: { label: "Always" }
};
