import { BitmapCache } from "@/core/features/thumbnails/bitmap_cache";
import { CoalescingBitmapCache } from "@/core/features/thumbnails/coalescing_bitmap_cache";
import { DecodeTarget } from "@/core/boundary/ports/remote_media/decode_target";
import { Media } from "@/core/domain/media/media";
import { Readable } from "@/core/utils/reactive/signal";
import { RemoteMedia } from "@/core/boundary/ports/remote_media/remote_media";
import { TaskQueue } from "@/core/utils/async/task_queue";
import { ThumbnailEvents } from "@/core/boundary/ports/thumbnail_events/thumbnail_events";
import { ThumbnailRequest } from "@/core/features/thumbnails/thumbnail_request";
import { Viewport } from "@/core/boundary/ports/viewport/viewport";

export interface ThumbnailLoaderConfiguration {
  readonly cacheCapacityBytes: number;
  readonly decodeConcurrency: number;
  readonly maxCanvasHeight: number;
  readonly supersampleByQuality: Readonly<Record<ThumbnailRequest["quality"], number>>;
  readonly thumbnailWidths: readonly number[];
  readonly minShownWidth: number;
  readonly resizeQuality: ResizeQuality;
}

export const DEFAULT_THUMBNAIL_LOADER_CONFIGURATION: ThumbnailLoaderConfiguration = {
  cacheCapacityBytes: 200 * 1_024 * 1_024,
  decodeConcurrency: 3,
  maxCanvasHeight: 16_000,
  // High stutters scrolling with Chrome's Skia Graphite on: the GPU takes 4× the new pixels (54 dropped frames per 10 s against 9).
  supersampleByQuality: { medium: 1, high: 2 },
  thumbnailWidths: [256, 384, 512, 768, 1_024, 1_536, 2_048, 3_072],
  minShownWidth: 150,
  resizeQuality: "high"
};

export interface ThumbnailLoaderDependencies {
  remoteMedia: Pick<RemoteMedia, "decodeImage">;
  viewport: Pick<Viewport, "readDevicePixelRatio">;
  thumbnailEvents: ThumbnailEvents;
  paused: Readable<boolean>;
}

export class ThumbnailLoader {
  private readonly coalescingBitmapCache: CoalescingBitmapCache;
  private readonly decodeTaskQueue: TaskQueue;

  constructor(private readonly configuration: ThumbnailLoaderConfiguration, private readonly dependencies: ThumbnailLoaderDependencies) {
    const { thumbnailEvents } = dependencies;
    const bitmapCache = new BitmapCache({ capacityBytes: configuration.cacheCapacityBytes }, { onEvict: thumbnailEvents.onEvict });

    this.coalescingBitmapCache = new CoalescingBitmapCache({
      bitmapCache,
      onHit: thumbnailEvents.onCacheHit,
      onJoin: thumbnailEvents.onJoin,
      onCancel: thumbnailEvents.onCancel
    });
    this.decodeTaskQueue = new TaskQueue({ concurrency: configuration.decodeConcurrency });
  }

  public load(thumbnailRequest: ThumbnailRequest, signal: AbortSignal): Promise<ImageBitmap | undefined> {
    const decodeTarget = this.buildDecodeTarget(thumbnailRequest);

    if (decodeTarget === undefined) {
      return Promise.resolve(undefined);
    }

    if (signal.aborted) {
      return Promise.reject(signal.reason);
    }
    const key = keyThumbnail(thumbnailRequest.media, decodeTarget);

    this.dependencies.thumbnailEvents.onRequest(key);
    const decode = this.createDecode(key, thumbnailRequest.media, decodeTarget);
    const enqueueDecode = (decodeSignal: AbortSignal): Promise<ImageBitmap> => this.decodeTaskQueue.enqueue(() => decode(decodeSignal), decodeSignal);
    return this.coalescingBitmapCache.get(key, enqueueDecode, signal);
  }

  public prefetch(thumbnailRequests: readonly ThumbnailRequest[]): void {
    const prefetches: Map<string, () => Promise<unknown>> = new Map();

    if (!this.dependencies.paused.peek()) {
      for (const thumbnailRequest of thumbnailRequests) {
        const decodeTarget = this.buildDecodeTarget(thumbnailRequest);

        if (decodeTarget === undefined) {
          continue;
        }
        const key = keyThumbnail(thumbnailRequest.media, decodeTarget);

        if (!this.coalescingBitmapCache.has(key)) {
          prefetches.set(key, () => this.startPrefetch(key, this.createDecode(key, thumbnailRequest.media, decodeTarget)));
        }
      }
    }
    this.decodeTaskQueue.setBackgroundTasks(prefetches);
  }

  private buildDecodeTarget({ tileWidth, intrinsicSize, objectFit, quality }: ThumbnailRequest): DecodeTarget | undefined {
    const { thumbnailWidths, supersampleByQuality, minShownWidth, maxCanvasHeight, resizeQuality } = this.configuration;
    const shownWidth = Math.round(tileWidth * this.dependencies.viewport.readDevicePixelRatio());

    if (shownWidth <= minShownWidth) {
      return undefined;
    }
    const listedWidth = thumbnailWidths.find(thumbnailWidth => thumbnailWidth >= shownWidth * supersampleByQuality[quality]) ?? Math.max(...thumbnailWidths);
    const width = Math.min(listedWidth, intrinsicSize.width > 0 ? intrinsicSize.width : Infinity);
    return { size: { width, height: objectFit === "cover" ? width : maxCanvasHeight }, objectFit, resizeQuality };
  }

  private createDecode(key: string, media: Media, decodeTarget: DecodeTarget): (signal: AbortSignal) => Promise<ImageBitmap> {
    return async signal => {
      const { remoteMedia, thumbnailEvents } = this.dependencies;

      thumbnailEvents.onDecodeStart(key);

      try {
        const decodedImage = await remoteMedia.decodeImage(media, signal, decodeTarget);
        return decodedImage.bitmap;
      } finally {
        thumbnailEvents.onDecodeEnd(key);
      }
    };
  }

  private startPrefetch(key: string, decode: (signal: AbortSignal) => Promise<ImageBitmap>): Promise<unknown> {
    if (this.coalescingBitmapCache.has(key)) {
      return Promise.resolve();
    }
    this.dependencies.thumbnailEvents.onPrefetch(key);
    return this.coalescingBitmapCache.get(key, decode);
  }
}

function keyThumbnail({ locator }: Media, { size, objectFit }: DecodeTarget): string {
  return `${locator}|${size.width}|${objectFit}`;
}
