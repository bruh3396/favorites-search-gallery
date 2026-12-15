import { MediaItem } from "@/core/domain/media/media_item";

export function putCurrentFirst<T extends MediaItem>(mediaItems: readonly T[], currentMediaItem: MediaItem | undefined): readonly T[] {
  const current = mediaItems.find(mediaItem => mediaItem.id === currentMediaItem?.id);
  return current === undefined ? mediaItems : [current, ...mediaItems.filter(mediaItem => mediaItem !== current)];
}
