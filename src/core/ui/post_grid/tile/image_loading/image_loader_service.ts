import { ImageLoader, ImageLoaderDependencies } from "@/core/ui/post_grid/tile/image_loading/image_loader";
import { Readable, computed } from "@/core/utils/reactive/signal";
import { Media } from "@/core/domain/media/media";
import { RateLimiter } from "@/core/utils/async/rate_limiter";
import { RemoteMedia } from "@/core/boundary/ports/remote_media/remote_media";
import { Scheduler } from "@/core/boundary/ports/scheduler/scheduler";
import { TileQuality } from "@/core/ui/post_grid/tile/image_loading/tile_quality";

export interface ImageLoaderServiceConfiguration {
  readonly decodeConcurrency: number;
  readonly maxCanvasHeight: number;
  readonly resizeQuality: ResizeQuality;
  readonly highOversample: number;
}

export const DEFAULT_IMAGE_LOADER_SERVICE_CONFIGURATION: ImageLoaderServiceConfiguration = {
  decodeConcurrency: 3,
  maxCanvasHeight: 16_000,
  resizeQuality: "high",
  // High stutters scrolling with Chrome's Skia Graphite on: the GPU takes 4× the new pixels (54 dropped frames per 10 s against 9).
  highOversample: 2
};

export interface ImageLoaderServiceDependencies {
  remoteMedia: Pick<RemoteMedia, "resolvePreviewUrl" | "decodeStill">;
  scheduler: Scheduler;
  tileQuality: Readable<TileQuality>;
  paused: Readable<boolean>;
}

export class ImageLoaderService {
  public readonly oversample: Readable<number>;
  private readonly decodeRateLimiter: RateLimiter;
  private readonly enabled: Readable<boolean>;

  constructor(private readonly configuration: ImageLoaderServiceConfiguration, private readonly dependencies: ImageLoaderServiceDependencies) {
    this.decodeRateLimiter = new RateLimiter({ concurrency: configuration.decodeConcurrency, ratePerSecond: Infinity }, dependencies.scheduler);
    this.enabled = computed(() => dependencies.tileQuality.value !== "low");
    this.oversample = computed(() => (dependencies.tileQuality.value === "high" ? configuration.highOversample : 1));
  }

  public resolvePreviewUrl(media: Media): string {
    return this.dependencies.remoteMedia.resolvePreviewUrl(media);
  }

  public createLoader(
    canvas: HTMLCanvasElement,
    media: Readable<Media>,
    { targetWidth, objectFit }: Pick<ImageLoaderDependencies, "targetWidth" | "objectFit">
  ): ImageLoader {
    const { maxCanvasHeight, resizeQuality } = this.configuration;
    const { paused, remoteMedia } = this.dependencies;
    return new ImageLoader({ maxCanvasHeight, resizeQuality }, {
      canvas, media, targetWidth, objectFit, enabled: this.enabled, paused,
      decodeForDraw: async(targetMedia, signal, decodeTarget): Promise<ImageBitmap> => {
        const { bitmap } = await this.decodeRateLimiter.run(() => remoteMedia.decodeStill(targetMedia, signal, decodeTarget), signal);
        return bitmap;
      }
    });
  }
}
