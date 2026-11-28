import { RULE34_CDN_URLS } from "@/adapters/rule34_cdn/client/rule34_cdn_urls";
import { WorkerImageDecoder } from "@/adapters/browser/image/worker_image_decoder";

export interface Rule34CdnImageDecoderDependencies {
  fetch: (url: string, init?: RequestInit) => Promise<Response>;
  loadImage: (url: string, signal?: AbortSignal) => Promise<HTMLImageElement>;
  decodeBitmap: (source: ImageBitmapSource, options?: ImageBitmapOptions) => Promise<ImageBitmap>;
  workerImageDecoder: Pick<WorkerImageDecoder, "decode">;
}

export class Rule34CdnImageDecoder {
  private readonly elementOnlyUrls = new Set<string>();

  constructor(private readonly dependencies: Rule34CdnImageDecoderDependencies) { }

  public async decode(url: string, signal?: AbortSignal, options?: ImageBitmapOptions): Promise<ImageBitmap> {
    if (this.elementOnlyUrls.has(url)) {
      return this.decodeOnMainThread(await this.loadElement(url, signal), options);
    }
    const workerBitmap = await this.dependencies.workerImageDecoder.decode(url, signal, options).catch(async(error: unknown) => {
      if (signal?.aborted === true) {
        throw error;
      }
      return this.decodeOnMainThread(await this.loadElement(url, signal), options);
    });
    return workerBitmap ?? this.decodeOnMainThread(await this.loadBlob(url, signal), options);
  }

  private decodeOnMainThread(source: ImageBitmapSource, options?: ImageBitmapOptions): Promise<ImageBitmap> {
    const downgradedOptions: ImageBitmapOptions | undefined = options?.resizeWidth === undefined ? options : { ...options, resizeQuality: "low" };
    return this.dependencies.decodeBitmap(source, downgradedOptions);
  }

  private async loadBlob(url: string, signal?: AbortSignal): Promise<ImageBitmapSource> {
    try {
      return await this.fetchBlob(url, signal);
    } catch (error) {
      if (signal?.aborted === true) {
        throw error;
      }
      return this.loadElement(url, signal);
    }
  }

  private async loadElement(url: string, signal?: AbortSignal): Promise<HTMLImageElement> {
    const image = await this.dependencies.loadImage(RULE34_CDN_URLS.wimg(url), signal);

    this.elementOnlyUrls.add(url);
    return image;
  }

  private async fetchBlob(url: string, signal?: AbortSignal): Promise<Blob> {
    const response = await this.dependencies.fetch(url, { signal });

    if (!response.ok) {
      throw new Error(`${url} answered ${response.status}`);
    }
    return response.blob();
  }
}
