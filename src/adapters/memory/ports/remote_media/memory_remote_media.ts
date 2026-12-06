import { DecodedImage } from "@/core/boundary/ports/remote_media/decoded_image";
import { Media } from "@/core/domain/media/media";
import { RemoteMedia } from "@/core/boundary/ports/remote_media/remote_media";
import { SQUARE_ASPECT_RATIO } from "@/core/utils/geometry/square_aspect_ratio";

export class MemoryRemoteMedia implements RemoteMedia {
  public resolveMedia(media: Media): Promise<Media> {
    return Promise.resolve(media);
  }

  public resolvePreviewUrl(media: Media): string {
    return media.locator;
  }

  public resolveOriginalUrl(media: Media): Promise<string> {
    return Promise.resolve(media.locator);
  }

  public decodeImage(): Promise<DecodedImage> {
    return Promise.resolve({ bitmap: { width: 1, height: 1, close: (): void => undefined } as ImageBitmap, intrinsicSize: { width: 1, height: 1 } });
  }

  public loadOriginal(media: Media): Promise<HTMLImageElement> {
    const image = document.createElement("img");

    image.src = media.locator;
    return Promise.resolve(image);
  }

  public fetchOriginal(media: Media): Promise<File> {
    return Promise.resolve(new File([media.locator], media.locator));
  }

  public probeDurationSeconds(): Promise<number> {
    return Promise.resolve(0);
  }

  public probePreviewAspectRatio(): Promise<number> {
    return Promise.resolve(SQUARE_ASPECT_RATIO);
  }
}
