export const FAVORITE_INDICATORS = ["off", "marked", "dimmed", "hidden"] as const;

export type FavoriteIndicator = (typeof FAVORITE_INDICATORS)[number];
