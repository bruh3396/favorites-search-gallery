export const FAVORITE_INDICATORS = ["off", "marked", "dimmed"] as const;

export type FavoriteIndicator = (typeof FAVORITE_INDICATORS)[number];

export const FAVORITE_INDICATOR_DEFINITIONS: Readonly<Record<FavoriteIndicator, { readonly label: string }>> = {
  off: { label: "Off" },
  marked: { label: "Marked" },
  dimmed: { label: "Dimmed" }
};
