import { Readable, computed } from "@/core/utils/reactive/signal";
import { LightboxMediaResolver } from "@/core/features/lightbox/media/lightbox_media_resolver";
import { Media } from "@/core/domain/media/media";
import { MediaItem } from "@/core/domain/media/media_item";
import { RemoteMedia } from "@/core/boundary/ports/remote_media/remote_media";
import { Resource } from "@/core/utils/reactive/resource";

export interface LightboxZoomableImageDependencies {
  remoteMedia: Pick<RemoteMedia, "loadOriginal">;
  lightboxMediaResolver: Pick<LightboxMediaResolver, "readMedia">;
  currentItem: Readable<MediaItem | undefined>;
  canLoad: Readable<boolean>;
  shown: Readable<boolean>;
}

export class LightboxZoomableImage {
  public readonly element: Readable<HTMLImageElement | undefined>;

  constructor({ remoteMedia, lightboxMediaResolver, currentItem, canLoad, shown }: LightboxZoomableImageDependencies) {
    const original = new Resource({
      source: computed((): Media | undefined => {
        const media = lightboxMediaResolver.readMedia(currentItem.value?.id ?? "");
        return media?.kind === "image" && canLoad.value ? media : undefined;
      }),
      load: (media: Media, signal): Promise<HTMLImageElement> => remoteMedia.loadOriginal(media, signal),
      disposeValue: (element): void => element.removeAttribute("src")
    });

    this.element = computed(() => (shown.value ? original.value.value : undefined));
  }
}
