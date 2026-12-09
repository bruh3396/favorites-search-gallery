export const THUMBNAIL_QUALITY_DEFINITIONS = {
  low: { label: "Low" },
  medium: { label: "Medium" },
  high: { label: "High" }
} as const;

export type ThumbnailQuality = keyof typeof THUMBNAIL_QUALITY_DEFINITIONS;

export const THUMBNAIL_QUALITIES = Object.keys(THUMBNAIL_QUALITY_DEFINITIONS) as readonly ThumbnailQuality[];
