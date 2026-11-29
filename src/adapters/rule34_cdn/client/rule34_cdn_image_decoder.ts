import { DecodeTarget } from "@/core/boundary/ports/remote_media/decode_target";
import { DecodedStill } from "@/core/boundary/ports/remote_media/decoded_still";
import { RULE34_CDN_URLS } from "@/adapters/rule34_cdn/client/rule34_cdn_urls";
import { Rule34CdnFetch } from "@/adapters/rule34_cdn/client/rule34_cdn_fetch";
import { WorkerImageDecoder } from "@/adapters/browser/image/worker_image_decoder";
import { fetchRule34CdnBlob } from "@/adapters/rule34_cdn/client/rule34_cdn_blob_fetcher";

export interface Rule34CdnImageDecoderDependencies {
  fetch: Rule34CdnFetch;
  fetchCrossOrigin: Rule34CdnFetch;
  decodeBitmap: (source: ImageBitmapSource, decodeTarget: DecodeTarget, resizeQuality: ResizeQuality) => Promise<DecodedStill>;
  workerImageDecoder: Pick<WorkerImageDecoder, "decode">;
}

export class Rule34CdnImageDecoder {
  private readonly hotlinkedUrls = new Set<string>();

  constructor(private readonly dependencies: Rule34CdnImageDecoderDependencies) { }

  public async decode(url: string, signal: AbortSignal, decodeTarget: DecodeTarget): Promise<DecodedStill> {
    if (this.hotlinkedUrls.has(url)) {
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

    this.hotlinkedUrls.add(url);
    return decodedStill;
  }

  private async decodeFromHost(url: string, signal: AbortSignal, decodeTarget: DecodeTarget): Promise<DecodedStill> {
    const { fetch, decodeBitmap, workerImageDecoder } = this.dependencies;
    const decodedStill = await workerImageDecoder.decode(url, signal, decodeTarget);
    return decodedStill ?? decodeBitmap(await fetchRule34CdnBlob(fetch, url, { signal }), decodeTarget, "low");
  }

  private async decodeFromWimg(url: string, signal: AbortSignal, decodeTarget: DecodeTarget): Promise<DecodedStill> {
    const { fetchCrossOrigin, decodeBitmap, workerImageDecoder } = this.dependencies;
    const blob = await fetchRule34CdnBlob(fetchCrossOrigin, RULE34_CDN_URLS.wimg(url), { signal });
    const decodedStill = await workerImageDecoder.decode(blob, signal, decodeTarget);
    return decodedStill ?? decodeBitmap(blob, decodeTarget, "low");
  }
}
