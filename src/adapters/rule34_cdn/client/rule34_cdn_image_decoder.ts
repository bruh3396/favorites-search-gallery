import { DecodeTarget } from "@/core/boundary/ports/remote_media/decode_target";
import { DecodedImage } from "@/core/boundary/ports/remote_media/decoded_image";
import { RULE34_CDN_URLS } from "@/adapters/rule34_cdn/client/rule34_cdn_urls";
import { RequestError } from "@/core/utils/error/request_error";
import { Rule34CdnFetch } from "@/adapters/rule34_cdn/client/rule34_cdn_fetch";
import { Scheduler } from "@/core/boundary/ports/scheduler/scheduler";
import { fetchRule34CdnBlob } from "@/adapters/rule34_cdn/client/rule34_cdn_blob_fetcher";

const TOO_MANY_REQUESTS = 429;

export interface Rule34CdnImageDecoderConfiguration {
  readonly mainThreadResizeQuality: ResizeQuality;
  readonly rateLimitPauseMs: number;
}

export const DEFAULT_RULE34_CDN_IMAGE_DECODER_CONFIGURATION: Rule34CdnImageDecoderConfiguration = {
  mainThreadResizeQuality: "low",
  rateLimitPauseMs: 2_000
};

export interface Rule34CdnImageDecoderDependencies {
  fetch: Rule34CdnFetch;
  fetchCrossOrigin: Rule34CdnFetch;
  scheduler: Pick<Scheduler, "now">;
  decodeBitmap: (source: ImageBitmapSource, decodeTarget: DecodeTarget) => Promise<DecodedImage>;
  decodeInWorker: (source: string | Blob, signal: AbortSignal, decodeTarget: DecodeTarget) => Promise<DecodedImage | undefined>;
}

export class Rule34CdnImageDecoder {
  private hostPausedUntil = 0;

  constructor(
    private readonly configuration: Rule34CdnImageDecoderConfiguration,
    private readonly dependencies: Rule34CdnImageDecoderDependencies
  ) { }

  public async decode(url: string, signal: AbortSignal, decodeTarget: DecodeTarget): Promise<DecodedImage> {
    const { scheduler } = this.dependencies;

    if (scheduler.now() < this.hostPausedUntil) {
      return this.decodeFromWimg(url, signal, decodeTarget);
    }

    try {
      return await this.decodeFromHost(url, signal, decodeTarget);
    } catch (error) {
      if (signal.aborted) {
        throw error;
      }

      if (error instanceof RequestError && error.status === TOO_MANY_REQUESTS) {
        this.hostPausedUntil = scheduler.now() + this.configuration.rateLimitPauseMs;
        return this.decodeFromWimg(url, signal, decodeTarget);
      }
    }
    return this.decodeFromWimg(url, signal, decodeTarget);
  }

  private async decodeFromHost(url: string, signal: AbortSignal, decodeTarget: DecodeTarget): Promise<DecodedImage> {
    const { fetch, decodeBitmap, decodeInWorker } = this.dependencies;
    const { mainThreadResizeQuality } = this.configuration;
    const decodedImage = await decodeInWorker(url, signal, decodeTarget);
    return decodedImage ?? decodeBitmap(await fetchRule34CdnBlob(fetch, url, { signal }), { ...decodeTarget, resizeQuality: mainThreadResizeQuality });
  }

  private async decodeFromWimg(url: string, signal: AbortSignal, decodeTarget: DecodeTarget): Promise<DecodedImage> {
    const { fetchCrossOrigin, decodeBitmap, decodeInWorker } = this.dependencies;
    const { mainThreadResizeQuality } = this.configuration;
    const blob = await fetchRule34CdnBlob(fetchCrossOrigin, RULE34_CDN_URLS.wimg(url), { signal });
    const decodedImage = await decodeInWorker(blob, signal, decodeTarget);
    return decodedImage ?? decodeBitmap(blob, { ...decodeTarget, resizeQuality: mainThreadResizeQuality });
  }
}
