import { Readable, computed, effect } from "@/core/utils/reactive/signal";
import { LightboxDecodeSize } from "@/core/features/lightbox/stage/image/lightbox_decode_size";
import { LightboxGifCache } from "@/core/features/lightbox/stage/gif/lightbox_gif_cache";
import { LightboxImageCache } from "@/core/features/lightbox/stage/image/lightbox_image_cache";
import { LightboxMediaElement } from "@/core/features/lightbox/stage/lightbox_media_element";
import { LightboxNavigation } from "@/core/features/lightbox/navigation/lightbox_navigation";
import { LightboxPreferences } from "@/core/features/lightbox/lightbox_preferences";
import { LightboxSlide } from "@/core/features/lightbox/stage/lightbox_slide";
import { LightboxVideoPlayer } from "@/core/features/lightbox/stage/video/lightbox_video_player";
import { MediaItem } from "@/core/domain/media/media_item";
import { MediaResolver } from "@/core/domain/media/media_resolver";
import { RemoteMedia } from "@/core/boundary/ports/remote_media/remote_media";
import { Resource } from "@/core/utils/reactive/resource";
import { Scheduler } from "@/core/utils/time/scheduler";
import { Size } from "@/core/utils/geometry/size";
import { Viewport } from "@/core/boundary/ports/viewport/viewport";
import { currentDocument } from "@/core/ui/h/h";
import { listPinnedItems } from "@/core/features/lightbox/stage/pinned_items_lister";

const IMAGE_CAPACITY = 16;
const IMAGE_BYTE_LIMIT = 200 * 1_024 * 1_024;
const IMAGE_RESIZE_QUALITY: ResizeQuality = "low";
const FRAME_SIZE_SETTLE_DELAY = 150;
const GIF_CAPACITY = 3;
const VIDEO_CAPACITY = 5;

export interface LightboxStageDependencies<T extends MediaItem> {
  scheduler: Pick<Scheduler, "schedule">;
  viewport: Pick<Viewport, "readDevicePixelRatio" | "readSize">;
  remoteMedia: Pick<RemoteMedia, "resolvePreviewUrl" | "resolveOriginalUrl" | "decodeImage" | "loadOriginal">;
  mediaResolver: Pick<MediaResolver, "resolve" | "readResolved" | "readMedia">;
  lightboxNavigation: Pick<LightboxNavigation<T>, "currentItem" | "neighbors">;
  lightboxPreferences: Pick<LightboxPreferences, "volume" | "muted">;
  retainedItems: Readable<readonly T[]>;
  prefetchedItems: Readable<readonly T[]>;
  isPresent: Readable<boolean>;
  frameSize: Readable<Size>;
}

export interface LightboxStage {
  readonly previousSlide: LightboxSlide;
  readonly currentSlide: LightboxSlide;
  readonly nextSlide: LightboxSlide;
  readonly previewUrl: Readable<string | undefined>;
  readonly shownMedia: Readable<LightboxMediaElement | undefined>;
  readonly mediaSize: Readable<Size | undefined>;
  togglePause(): void;
  toggleMute(): void;
}

export function createLightboxStage<T extends MediaItem>(dependencies: LightboxStageDependencies<T>): LightboxStage {
  const { scheduler, viewport, remoteMedia, mediaResolver, lightboxNavigation, lightboxPreferences } = dependencies;
  const { retainedItems, prefetchedItems, isPresent, frameSize } = dependencies;
  const ownerDocument = currentDocument();
  const pinnedItems = computed(() => listPinnedItems(retainedItems.value, prefetchedItems.value, { shown: isPresent.value }));

  effect(() => {
    const currentItem = lightboxNavigation.currentItem.value;

    mediaResolver.resolve(currentItem === undefined ? pinnedItems.value : [currentItem, ...pinnedItems.value]);
  });
  const lightboxDecodeSize = new LightboxDecodeSize({ settleDelay: FRAME_SIZE_SETTLE_DELAY }, { scheduler, viewport, frameSize });
  const lightboxImageCache = new LightboxImageCache(
    { capacity: IMAGE_CAPACITY, byteLimit: IMAGE_BYTE_LIMIT, resizeQuality: IMAGE_RESIZE_QUALITY },
    { decodeSize: lightboxDecodeSize.size, remoteMedia, mediaResolver, currentItem: lightboxNavigation.currentItem, pinnedItems }
  );
  const lightboxGifCache = new LightboxGifCache(
    { capacity: GIF_CAPACITY },
    { remoteMedia, mediaResolver, currentItem: lightboxNavigation.currentItem, pinnedItems }
  );
  const lightboxVideoPlayer = new LightboxVideoPlayer(
    { capacity: VIDEO_CAPACITY },
    {
      remoteMedia, mediaResolver, currentItem: lightboxNavigation.currentItem, pinnedItems,
      volume: lightboxPreferences.volume, muted: lightboxPreferences.muted
    }
  );
  const { decodedLightboxImage } = lightboxImageCache;
  const { gif } = lightboxGifCache;
  const { video } = lightboxVideoPlayer;
  const image = computed(() => decodedLightboxImage.value?.canvas);
  const previewUrl = new Resource({
    source: lightboxNavigation.currentItem,
    load: (item: T): Promise<string> => resolveDecodedUrl(ownerDocument, remoteMedia.resolvePreviewUrl(item.media))
  }).value;
  const { neighbors } = lightboxNavigation;
  const noVideo = computed((): HTMLVideoElement | undefined => undefined);
  const createNeighborSlide = (neighbor: Readable<T | undefined>, hasMedia: Readable<boolean>): LightboxSlide => {
    const neighborImage = computed(() => (neighbor.value === undefined || !hasMedia.value ? undefined : lightboxImageCache.readCanvas(neighbor.value.id)));
    const neighborGif = computed(() => (neighbor.value === undefined || !hasMedia.value ? undefined : lightboxGifCache.readGif(neighbor.value.id)));
    return {
      image: neighborImage,
      gif: neighborGif,
      video: noVideo,
      placeholderUrl: computed(() => {
        const item = neighbor.value;
        const isDecoded = neighborImage.value !== undefined || neighborGif.value !== undefined;
        return item === undefined || isDecoded ? undefined : remoteMedia.resolvePreviewUrl(item.media);
      })
    };
  };
  return {
    previousSlide: createNeighborSlide(
      computed(() => neighbors.value.previous),
      computed(() => neighbors.value.previous !== neighbors.value.next)
    ),
    currentSlide: {
      image, gif, video,
      placeholderUrl: computed(() => {
        const isVideo = mediaResolver.readMedia(lightboxNavigation.currentItem.value?.id ?? "")?.kind === "video";
        const isCovered = isVideo || image.value !== undefined || gif.value !== undefined;
        return isCovered ? undefined : previewUrl.value;
      })
    },
    nextSlide: createNeighborSlide(computed(() => neighbors.value.next), computed(() => true)),
    previewUrl,
    shownMedia: computed(() => image.value ?? gif.value ?? video.value),
    mediaSize: computed(() => {
      const currentDecodedLightboxImage = decodedLightboxImage.value;
      const currentGif = gif.value;

      if (currentDecodedLightboxImage !== undefined) {
        return currentDecodedLightboxImage.intrinsicSize;
      }
      return currentGif === undefined ? undefined : { width: currentGif.naturalWidth, height: currentGif.naturalHeight };
    }),
    togglePause: (): void => lightboxVideoPlayer.togglePause(),
    toggleMute: (): void => lightboxVideoPlayer.toggleMute()
  };
}

async function resolveDecodedUrl(ownerDocument: Document, url: string): Promise<string> {
  const image = ownerDocument.createElement("img");

  image.src = url;
  await image.decode();
  return url;
}
