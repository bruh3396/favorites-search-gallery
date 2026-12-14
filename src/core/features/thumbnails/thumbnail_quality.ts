import { Icon } from "@/core/ui/components/shared/icon/icon";

export const THUMBNAIL_QUALITIES = ["low", "medium", "high"] as const;

export type ThumbnailQuality = (typeof THUMBNAIL_QUALITIES)[number];

export const THUMBNAIL_QUALITY_DEFINITIONS: Readonly<Record<ThumbnailQuality, { readonly label: string; readonly icon: Icon }>> = {
  low: { label: "Low", icon: "signalLow" },
  medium: { label: "Medium", icon: "signalMedium" },
  high: { label: "High", icon: "signalHigh" }
};
