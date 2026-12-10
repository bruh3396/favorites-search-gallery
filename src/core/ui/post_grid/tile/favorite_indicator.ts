export const FAVORITE_INDICATORS = ["off", "marked", "dimmed"] as const;

export type FavoriteIndicator = (typeof FAVORITE_INDICATORS)[number];
