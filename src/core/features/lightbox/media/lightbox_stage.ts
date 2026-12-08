import { Readable, computed, effect } from "@/core/utils/reactive/signal";
import { LightboxImageCache } from "@/core/features/lightbox/media/image/lightbox_image_cache";
import { LightboxMediaElement } from "@/core/features/lightbox/media/lightbox_media_element";
import { MediaItem } from "@/core/domain/media/media_item";
import { MediaResolver } from "@/core/domain/media/media_resolver";
import { RemoteMedia } from "@/core/boundary/ports/remote_media/remote_media";
import { Resource } from "@/core/utils/reactive/resource";
import { Size } from "@/core/utils/geometry/size";
import { currentDocument } from "@/core/ui/h/h";

export interface LightboxStageDependencies<T extends MediaItem> {
  decodedLightboxImage: LightboxImageCache["decodedLightboxImage"];
  gif: Readable<HTMLImageElement | undefined>;
  video: Readable<HTMLVideoElement | undefined>;
  remoteMedia: Pick<RemoteMedia, "resolvePreviewUrl">;
  mediaResolver: Pick<MediaResolver, "resolve" | "readMedia">;
  currentItem: Readable<T | undefined>;
  pinnedItems: Readable<readonly T[]>;
}

export class LightboxStage<T extends MediaItem> {
  public readonly image: Readable<HTMLCanvasElement | undefined>;
  public readonly previewUrl: Readable<string | undefined>;
  public readonly shownPlaceholderUrl: Readable<string | undefined>;
  public readonly shownMedia: Readable<LightboxMediaElement | undefined>;
  public readonly mediaSize: Readable<Size | undefined>;

  constructor({ decodedLightboxImage, gif, video, remoteMedia, mediaResolver, currentItem, pinnedItems }: LightboxStageDependencies<T>) {
    const ownerDocument = currentDocument();

    this.image = computed(() => decodedLightboxImage.value?.canvas);
    this.previewUrl = new Resource({
      source: currentItem,
      load: (item: T): Promise<string> => resolveDecodedUrl(ownerDocument, remoteMedia.resolvePreviewUrl(item.media))
    }).value;
    this.shownPlaceholderUrl = computed(() => {
      const isVideo = mediaResolver.readMedia(currentItem.value?.id ?? "")?.kind === "video";
      const isCovered = isVideo || this.image.value !== undefined || gif.value !== undefined;
      return isCovered ? undefined : this.previewUrl.value;
    });
    this.shownMedia = computed(() => this.image.value ?? gif.value ?? video.value);
    this.mediaSize = computed(() => {
      const currentDecodedLightboxImage = decodedLightboxImage.value;
      const currentGif = gif.value;

      if (currentDecodedLightboxImage !== undefined) {
        return currentDecodedLightboxImage.intrinsicSize;
      }
      return currentGif === undefined ? undefined : { width: currentGif.naturalWidth, height: currentGif.naturalHeight };
    });
    effect(() => {
      const current = currentItem.value;

      mediaResolver.resolve(current === undefined ? pinnedItems.value : [current, ...pinnedItems.value]);
    });
  }
}

async function resolveDecodedUrl(ownerDocument: Document, url: string): Promise<string> {
  const image = ownerDocument.createElement("img");

  image.src = url;
  await image.decode();
  return url;
}
