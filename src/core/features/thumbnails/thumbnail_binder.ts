import { Readable, effect } from "@/core/utils/reactive/signal";
import { ThumbnailLoader } from "@/core/features/thumbnails/thumbnail_loader";
import { ThumbnailQuality } from "@/core/features/thumbnails/thumbnail_quality";
import { ThumbnailRequest } from "@/core/features/thumbnails/thumbnail_request";
import { hasMedia } from "@/core/domain/media/media";

interface ThumbnailBinding {
  readonly canvas: HTMLCanvasElement;
  readonly request: Readable<Omit<ThumbnailRequest, "quality">>;
  readonly active: Readable<boolean>;
  readonly quality: Readable<ThumbnailQuality>;
  readonly paused: Readable<boolean>;
  readonly load: ThumbnailLoader["load"];
  onDraw: () => void;
  onClear: () => void;
}

export function bindThumbnail({ canvas, request, active, quality, paused, load, onDraw, onClear }: ThumbnailBinding): () => void {
  let drawnThumbnailRequest: ThumbnailRequest | undefined;
  let loadingThumbnailRequest: ThumbnailRequest | undefined;
  let controller: AbortController | undefined;

  const abortLoad = (): void => {
    controller?.abort();
    controller = undefined;
    loadingThumbnailRequest = undefined;
  };

  const clear = (): void => {
    abortLoad();

    if (drawnThumbnailRequest !== undefined) {
      drawnThumbnailRequest = undefined;
      canvas.hidden = true;
      onClear();
    }
  };

  const draw = (bitmap: ImageBitmap, thumbnailRequest: ThumbnailRequest): void => {
    const context = canvas.getContext("2d");

    if (context === null) {
      return;
    }
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    context.drawImage(bitmap, 0, 0);
    canvas.hidden = false;
    drawnThumbnailRequest = thumbnailRequest;
    onDraw();
  };

  const startLoad = (thumbnailRequest: ThumbnailRequest): void => {
    const startedController = new AbortController();
    const settle = (): boolean => {
      if (controller !== startedController) {
        return false;
      }
      controller = undefined;
      loadingThumbnailRequest = undefined;
      return true;
    };

    abortLoad();
    controller = startedController;
    loadingThumbnailRequest = thumbnailRequest;
    load(thumbnailRequest, startedController.signal).then(
      bitmap => {
        if (settle() && bitmap !== undefined) {
          draw(bitmap, thumbnailRequest);
        }
      },
      (error: unknown) => {
        if (settle()) {
          console.error(error);
        }
      }
    );
  };

  const update = (): void => {
    const currentQuality = quality.value;

    if (currentQuality === "low") {
      clear();
      return;
    }

    if (!active.value || paused.value) {
      abortLoad();
      return;
    }
    const thumbnailRequest: ThumbnailRequest = { ...request.value, quality: currentQuality };

    if (!hasMedia(thumbnailRequest.media) || isSameRequest(thumbnailRequest, drawnThumbnailRequest)) {
      abortLoad();
      return;
    }

    if (!isSameRequest(thumbnailRequest, loadingThumbnailRequest)) {
      startLoad(thumbnailRequest);
    }
  };
  const stop = effect(update);
  return (): void => {
    stop();
    abortLoad();
  };
}

function isSameRequest(thumbnailRequest: ThumbnailRequest, comparedThumbnailRequest: ThumbnailRequest | undefined): boolean {
  return comparedThumbnailRequest !== undefined &&
    thumbnailRequest.media.locator === comparedThumbnailRequest.media.locator &&
    thumbnailRequest.tileWidth === comparedThumbnailRequest.tileWidth &&
    thumbnailRequest.objectFit === comparedThumbnailRequest.objectFit &&
    thumbnailRequest.intrinsicSize.width === comparedThumbnailRequest.intrinsicSize.width &&
    thumbnailRequest.quality === comparedThumbnailRequest.quality;
}
