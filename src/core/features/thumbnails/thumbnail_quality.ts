export const THUMBNAIL_QUALITIES = ["low", "medium", "high"] as const;

export type ThumbnailQuality = (typeof THUMBNAIL_QUALITIES)[number];
