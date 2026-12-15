import { Readable } from "@/core/utils/reactive/signal";

export interface LightboxSlide {
  readonly placeholderUrl: Readable<string | undefined>;
  readonly image: Readable<HTMLCanvasElement | undefined>;
  readonly gif: Readable<HTMLImageElement | undefined>;
  readonly video: Readable<HTMLVideoElement | undefined>;
}
