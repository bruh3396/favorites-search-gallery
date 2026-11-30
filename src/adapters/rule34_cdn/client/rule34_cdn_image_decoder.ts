import { DecodeTarget } from "@/core/boundary/ports/remote_media/decode_target";
import { DecodedStill } from "@/core/boundary/ports/remote_media/decoded_still";
import { RULE34_CDN_URLS } from "@/adapters/rule34_cdn/client/rule34_cdn_urls";
import { Rule34CdnFetch } from "@/adapters/rule34_cdn/client/rule34_cdn_fetch";
import { fetchRule34CdnBlob } from "@/adapters/rule34_cdn/client/rule34_cdn_blob_fetcher";

export interface Rule34CdnImageDecoderConfiguration {
  readonly mainThreadResizeQuality: ResizeQuality;
}

export const DEFAULT_RULE34_CDN_IMAGE_DECODER_CONFIGURATION: Rule34CdnImageDecoderConfiguration = {
  mainThreadResizeQuality: "low"
};

export interface Rule34CdnImageDecoderDependencies {
  fetch: Rule34CdnFetch;
  fetchCrossOrigin: Rule34CdnFetch;
  decodeBitmap: (source: ImageBitmapSource, decodeTarget: DecodeTarget) => Promise<DecodedStill>;
  decodeInWorker: (source: string | Blob, signal: AbortSignal, decodeTarget: DecodeTarget) => Promise<DecodedStill | undefined>;
  isHotlinked: (url: string) => boolean;
  markHotlinked: (url: string) => void;
}

export class Rule34CdnImageDecoder {
  constructor(
    private readonly configuration: Rule34CdnImageDecoderConfiguration,
    private readonly dependencies: Rule34CdnImageDecoderDependencies
  ) { }

  public async decode(url: string, signal: AbortSignal, decodeTarget: DecodeTarget): Promise<DecodedStill> {
    const { isHotlinked, markHotlinked } = this.dependencies;

    if (isHotlinked(url)) {
      return this.decodeFromWimg(url, signal, decodeTarget);
    }

    try {
      return await this.decodeFromHost(url, signal, decodeTarget);
    } catch (error) {
      if (signal.aborted) {
        throw error;
      }
    }
    const decodedStill = await this.decodeFromWimg(url, signal, decodeTarget);

    markHotlinked(url);
    return decodedStill;
  }

  private async decodeFromHost(url: string, signal: AbortSignal, decodeTarget: DecodeTarget): Promise<DecodedStill> {
    const { fetch, decodeBitmap, decodeInWorker } = this.dependencies;
    const { mainThreadResizeQuality } = this.configuration;
    const decodedStill = await decodeInWorker(url, signal, decodeTarget);
    return decodedStill ?? decodeBitmap(await fetchRule34CdnBlob(fetch, url, { signal }), { ...decodeTarget, resizeQuality: mainThreadResizeQuality });
  }

  private async decodeFromWimg(url: string, signal: AbortSignal, decodeTarget: DecodeTarget): Promise<DecodedStill> {
    const { fetchCrossOrigin, decodeBitmap, decodeInWorker } = this.dependencies;
    const { mainThreadResizeQuality } = this.configuration;
    const blob = await fetchRule34CdnBlob(fetchCrossOrigin, RULE34_CDN_URLS.wimg(url), { signal });
    const decodedStill = await decodeInWorker(blob, signal, decodeTarget);
    return decodedStill ?? decodeBitmap(blob, { ...decodeTarget, resizeQuality: mainThreadResizeQuality });
  }
}
