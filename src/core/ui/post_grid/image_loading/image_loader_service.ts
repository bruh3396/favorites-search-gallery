import { ImageLoader } from "@/core/ui/post_grid/image_loading/image_loader";
import { Media } from "@/core/domain/media/media";
import { RateLimiter } from "@/core/utils/async/rate_limiter";
import { Readable } from "@/core/utils/reactive/signal";
import { RemoteMedia } from "@/core/boundary/ports/remote_media/remote_media";
import { Scheduler } from "@/core/boundary/ports/scheduler/scheduler";

export interface ImageLoaderServiceConfiguration {
  readonly decodeConcurrency: number;
  readonly maxCanvasHeight: number;
}

export const DEFAULT_IMAGE_LOADER_SERVICE_CONFIGURATION: ImageLoaderServiceConfiguration = {
  decodeConcurrency: 3,
  maxCanvasHeight: 16_000
};

export interface ImageLoaderServiceDependencies {
  remoteMedia: Pick<RemoteMedia, "resolvePreviewUrl" | "decodeStill">;
  scheduler: Scheduler;
  enabled: Readable<boolean>;
  paused: Readable<boolean>;
}

export class ImageLoaderService {
  private readonly decodeRateLimiter: RateLimiter;

  constructor(private readonly configuration: ImageLoaderServiceConfiguration, private readonly dependencies: ImageLoaderServiceDependencies) {
    this.decodeRateLimiter = new RateLimiter({ concurrency: configuration.decodeConcurrency, ratePerSecond: Infinity }, dependencies.scheduler);
  }

  public resolvePreviewUrl(media: Media): string {
    return this.dependencies.remoteMedia.resolvePreviewUrl(media);
  }

  public createLoader(canvas: HTMLCanvasElement, media: Media, targetWidth: Readable<number>): ImageLoader {
    const { maxCanvasHeight } = this.configuration;
    const { enabled, paused, remoteMedia } = this.dependencies;
    return new ImageLoader({ maxCanvasHeight }, {
      canvas, media, targetWidth, enabled, paused,
      decodeForDraw: (targetMedia, signal, width) => this.decodeRateLimiter.run(() => remoteMedia.decodeStill(targetMedia, signal, width), signal)
    });
  }
}
