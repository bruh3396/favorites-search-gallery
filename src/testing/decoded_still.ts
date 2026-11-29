import { DecodedStill } from "@/core/boundary/ports/remote_media/decoded_still";

export function createDecodedStill(overrides: Partial<DecodedStill> = {}): DecodedStill {
  return {
    bitmap: { width: 1, height: 1, close: (): void => undefined } as ImageBitmap,
    intrinsicSize: { width: 1, height: 1 },
    ...overrides
  };
}
