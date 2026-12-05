import { DecodedImage } from "@/core/boundary/ports/remote_media/decoded_image";

export function createDecodedImage(overrides: Partial<DecodedImage> = {}): DecodedImage {
  return {
    bitmap: { width: 1, height: 1, close: (): void => undefined } as ImageBitmap,
    intrinsicSize: { width: 1, height: 1 },
    ...overrides
  };
}
