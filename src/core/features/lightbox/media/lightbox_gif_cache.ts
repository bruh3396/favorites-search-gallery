import { Readable, computed, effect } from "@/core/utils/reactive/signal";
import { LightboxMediaCache } from "@/core/features/lightbox/media/lightbox_media_cache";
import { LightboxMediaResolver } from "@/core/features/lightbox/media/lightbox_media_resolver";
import { MediaItem } from "@/core/domain/media/media_item";
import { RemoteMedia } from "@/core/boundary/ports/remote_media/remote_media";
import { onCleanup } from "@/core/utils/reactive/scope";
import { putCurrentFirst } from "@/core/features/lightbox/media/media_item_utilities";

export interface LightboxGifCacheConfiguration {
  readonly capacity: number;
}

export interface LightboxGifCacheDependencies {
  remoteMedia: Pick<RemoteMedia, "loadOriginal">;
  lightboxMediaResolver: Pick<LightboxMediaResolver, "readResolved">;
  currentItem: Readable<MediaItem | undefined>;
  retainedItems: Readable<readonly MediaItem[]>;
}

export class LightboxGifCache {
  public readonly gif: Readable<HTMLImageElement | undefined>;

  constructor(configuration: LightboxGifCacheConfiguration, { remoteMedia, lightboxMediaResolver, currentItem, retainedItems }: LightboxGifCacheDependencies) {
    const lightboxMediaCache = new LightboxMediaCache<HTMLImageElement>({ kind: "gif", capacity: configuration.capacity }, {
      load: (media, signal): Promise<HTMLImageElement> => remoteMedia.loadOriginal(media, signal),
      release: (gif): void => gif.removeAttribute("src")
    });

    this.gif = computed(() => lightboxMediaCache.loaded.value.get(currentItem.value?.id ?? ""));
    effect(() => lightboxMediaCache.pin(putCurrentFirst(lightboxMediaResolver.readResolved(retainedItems.value), currentItem.value)));
    onCleanup(() => lightboxMediaCache.dispose());
  }
}
