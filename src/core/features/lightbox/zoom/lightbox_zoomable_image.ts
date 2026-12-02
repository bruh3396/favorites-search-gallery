import { Readable, computed } from "@/core/utils/reactive/signal";
import { Media } from "@/core/domain/media/media";
import { MediaItem } from "@/core/domain/media/media_item";
import { MediaResolver } from "@/core/features/media/media_resolver";
import { RemoteMedia } from "@/core/boundary/ports/remote_media/remote_media";
import { Resource } from "@/core/utils/reactive/resource";

export interface LightboxZoomableImageDependencies {
  remoteMedia: Pick<RemoteMedia, "loadOriginal">;
  mediaResolver: Pick<MediaResolver, "readMedia">;
  currentItem: Readable<MediaItem | undefined>;
  canLoad: Readable<boolean>;
  shown: Readable<boolean>;
}

export class LightboxZoomableImage {
  public readonly element: Readable<HTMLImageElement | undefined>;

  constructor({ remoteMedia, mediaResolver, currentItem, canLoad, shown }: LightboxZoomableImageDependencies) {
    const original = new Resource({
      source: computed((): Media | undefined => {
        const media = mediaResolver.readMedia(currentItem.value?.id ?? "");
        return media?.kind === "image" && canLoad.value ? media : undefined;
      }),
      load: (media: Media, signal): Promise<HTMLImageElement> => remoteMedia.loadOriginal(media, signal),
      disposeValue: (element): void => element.removeAttribute("src")
    });

    this.element = computed(() => (shown.value ? original.value.value : undefined));
  }
}
