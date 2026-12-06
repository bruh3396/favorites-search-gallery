import { NO_MEDIA } from "@/core/domain/media/media";
import { TaggedMediaItem } from "@/core/features/bulk_download/tagged_media_item";

export function createTaggedMediaItem(overrides: Partial<TaggedMediaItem> = {}): TaggedMediaItem {
  return {
    id: "0",
    media: NO_MEDIA,
    tags: new Set(),
    ...overrides
  };
}

export function createTaggedMediaItems(...taggedMediaItemIds: string[]): TaggedMediaItem[] {
  return taggedMediaItemIds.map(id => createTaggedMediaItem({ id }));
}
