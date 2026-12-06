import { MediaItem } from "@/core/domain/media/media_item";
import { NO_MEDIA } from "@/core/domain/media/media";
import { Searchable } from "@/core/domain/search/searchable";

export function createMediaItem(overrides: Partial<MediaItem & Searchable> = {}): MediaItem & Searchable {
  return {
    id: "0",
    media: NO_MEDIA,
    tags: new Set(),
    ...overrides
  };
}

export function createMediaItems(...mediaItemIds: string[]): (MediaItem & Searchable)[] {
  return mediaItemIds.map(id => createMediaItem({ id }));
}
