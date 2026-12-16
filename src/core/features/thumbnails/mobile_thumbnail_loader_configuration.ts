import { DEFAULT_THUMBNAIL_LOADER_CONFIGURATION, ThumbnailLoaderConfiguration } from "@/core/features/thumbnails/thumbnail_loader";

export const MOBILE_THUMBNAIL_LOADER_CONFIGURATION: ThumbnailLoaderConfiguration = {
  ...DEFAULT_THUMBNAIL_LOADER_CONFIGURATION,
  cacheCapacityBytes: 64 * 1_024 * 1_024
};
