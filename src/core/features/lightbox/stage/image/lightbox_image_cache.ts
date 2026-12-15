import { Readable, computed, effect, untracked } from "@/core/utils/reactive/signal";
import { LightboxMediaCache } from "@/core/features/lightbox/stage/lightbox_media_cache";
import { MediaItem } from "@/core/domain/media/media_item";
import { MediaResolver } from "@/core/domain/media/media_resolver";
import { RemoteMedia } from "@/core/boundary/ports/remote_media/remote_media";
import { Size } from "@/core/utils/geometry/size";
import { containSize } from "@/core/utils/geometry/contain_size";
import { currentDocument } from "@/core/ui/h/h";
import { onCleanup } from "@/core/utils/reactive/scope";
import { putCurrentFirst } from "@/core/features/lightbox/stage/media_item_utilities";

const BYTES_PER_PIXEL = 4;

export interface LightboxImageCacheConfiguration {
  readonly capacity: number;
  readonly byteLimit: number;
  readonly resizeQuality: ResizeQuality;
}

export interface LightboxImageCacheDependencies {
  decodeSize: Readable<Size>;
  remoteMedia: Pick<RemoteMedia, "decodeImage">;
  mediaResolver: Pick<MediaResolver, "readResolved" | "readMedia">;
  currentItem: Readable<MediaItem | undefined>;
  pinnedItems: Readable<readonly MediaItem[]>;
}

interface DecodedLightboxImage {
  readonly canvas: HTMLCanvasElement;
  readonly intrinsicSize: Size;
}

export class LightboxImageCache {
  public readonly decodedLightboxImage: Readable<DecodedLightboxImage | undefined>;
  private readonly mediaCache: LightboxMediaCache<DecodedLightboxImage>;

  constructor(configuration: LightboxImageCacheConfiguration, dependencies: LightboxImageCacheDependencies) {
    const { decodeSize, remoteMedia, mediaResolver, currentItem, pinnedItems } = dependencies;
    const ownerDocument = currentDocument();
    const lightboxMediaCache = new LightboxMediaCache<DecodedLightboxImage>({
      kind: "image", capacity: configuration.capacity, costLimit: configuration.byteLimit
    }, {
      load: async(media, signal): Promise<DecodedLightboxImage> => {
        const { bitmap, intrinsicSize } = await remoteMedia.decodeImage(media, signal, {
          size: decodeSize.peek(), objectFit: "contain", resizeQuality: configuration.resizeQuality
        });
        const canvas = drawBitmap(ownerDocument, bitmap);

        bitmap.close();
        return { canvas, intrinsicSize };
      },
      release: ({ canvas }): void => {
        canvas.width = 0;
        canvas.height = 0;
      },
      measureCost: ({ canvas }): number => canvas.width * canvas.height * BYTES_PER_PIXEL
    });

    this.mediaCache = lightboxMediaCache;
    this.decodedLightboxImage = computed(() => lightboxMediaCache.loaded.value.get(currentItem.value?.id ?? ""));
    effect(() => lightboxMediaCache.pin(putCurrentFirst(mediaResolver.readResolved(pinnedItems.value), currentItem.value)));
    let previousDecodeSize = decodeSize.peek();

    effect(() => {
      const size = decodeSize.value;
      const id = currentItem.value?.id;

      untracked(() => {
        const isNewSize = !isSameSize(size, previousDecodeSize);
        const currentDecodedLightboxImage = this.decodedLightboxImage.peek();

        previousDecodeSize = size;

        if (id === undefined || mediaResolver.readMedia(id)?.kind !== "image") {
          return;
        }
        const isMisfit = currentDecodedLightboxImage === undefined ? isNewSize : !fitsSize(currentDecodedLightboxImage, size);

        if (isMisfit) {
          lightboxMediaCache.reload(id);
        }
      });
    });
    onCleanup(() => lightboxMediaCache.dispose());
  }

  public readCanvas(id: string): HTMLCanvasElement | undefined {
    return this.mediaCache.loaded.value.get(id)?.canvas;
  }
}

function fitsSize({ canvas, intrinsicSize }: DecodedLightboxImage, size: Size): boolean {
  return isSameSize({ width: canvas.width, height: canvas.height }, containSize(intrinsicSize, size));
}

function isSameSize(size: Size, otherSize: Size): boolean {
  return size.width === otherSize.width && size.height === otherSize.height;
}

function drawBitmap(ownerDocument: Document, bitmap: ImageBitmap): HTMLCanvasElement {
  const canvas = ownerDocument.createElement("canvas");

  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0);
  return canvas;
}
