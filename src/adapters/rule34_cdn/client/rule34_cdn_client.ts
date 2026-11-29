import { Rule34CdnFileExtension, isRule34CdnFileExtension } from "@/adapters/rule34_cdn/client/rule34_cdn_file_extension";
import { Rule34CdnImageDecoder, Rule34CdnImageDecoderDependencies } from "@/adapters/rule34_cdn/client/rule34_cdn_image_decoder";
import { DecodeTarget } from "@/core/boundary/ports/remote_media/decode_target";
import { DecodedStill } from "@/core/boundary/ports/remote_media/decoded_still";
import { Media } from "@/core/domain/media/media";
import { MediaKind } from "@/core/domain/media/media_kind";
import { RULE34_CDN_URLS } from "@/adapters/rule34_cdn/client/rule34_cdn_urls";
import { Rule34CdnExtensionProber } from "@/adapters/rule34_cdn/client/rule34_cdn_extension_prober";
import { Rule34CdnVideoDurationProber } from "@/adapters/rule34_cdn/client/rule34_cdn_video_duration_prober";
import { Scheduler } from "@/core/boundary/ports/scheduler/scheduler";
import { fetchRule34CdnBlob } from "@/adapters/rule34_cdn/client/rule34_cdn_blob_fetcher";
import { mintRule34CdnMedia } from "@/adapters/rule34_cdn/client/rule34_cdn_media_minter";
import { parseRule34CdnFileUrl } from "@/adapters/rule34_cdn/client/rule34_cdn_file_url_parser";
import { readRule34CdnLocator } from "@/adapters/rule34_cdn/client/rule34_cdn_locator";

export interface Rule34CdnClientDependencies extends Rule34CdnImageDecoderDependencies {
  scheduler: Scheduler;
  loadImageElement: (url: string, signal?: AbortSignal) => Promise<HTMLImageElement>;
}

const KIND_EXTENSIONS: Record<MediaKind, Rule34CdnFileExtension | null> = { image: null, video: "mp4", gif: "gif" };
const FALLBACK_EXTENSION: Rule34CdnFileExtension = "jpg";

export class Rule34CdnClient {
  private readonly extensionProber: Rule34CdnExtensionProber;
  private readonly videoDurationProber: Rule34CdnVideoDurationProber;
  private readonly imageDecoder: Rule34CdnImageDecoder;

  constructor(private readonly dependencies: Rule34CdnClientDependencies) {
    const { fetch, fetchCrossOrigin, scheduler, decodeBitmap, workerImageDecoder } = dependencies;

    this.extensionProber = new Rule34CdnExtensionProber({ fetch, scheduler });
    this.videoDurationProber = new Rule34CdnVideoDurationProber({ scheduler });
    this.imageDecoder = new Rule34CdnImageDecoder({ fetch, fetchCrossOrigin, decodeBitmap, workerImageDecoder });
  }

  public mintMediaFromUrl({ url, tags }: { url: string; tags: string }): Media | null {
    const rule34CdnLocator = parseRule34CdnFileUrl(url);
    return rule34CdnLocator === null ? null : mintRule34CdnMedia({ rule34CdnLocator, tags });
  }

  public mintMediaFromParts({ directory, stem, extension, tags }: { directory: number; stem: string; extension: string; tags: string }): Media {
    const rule34CdnLocator = { directory: String(directory), stem, extension: isRule34CdnFileExtension(extension) ? extension : null };
    return mintRule34CdnMedia({ rule34CdnLocator, tags });
  }

  // Correcting the tag guess is off for now: the probe turned post list videos into their jpg stills
  public resolveMedia(media: Media): Promise<Media> {
    return Promise.resolve(media);
  }

  public previewUrl(media: Media): string {
    return RULE34_CDN_URLS.preview(media.locator);
  }

  public async originalUrl(media: Media): Promise<string> {
    return RULE34_CDN_URLS.file(media.locator, await this.extension(media));
  }

  public stillUrl(media: Media): Promise<string> {
    return media.kind === "video" ? Promise.resolve(RULE34_CDN_URLS.file(media.locator, "jpg")) : this.originalUrl(media);
  }

  public async decodeStill(media: Media, signal: AbortSignal, decodeTarget: DecodeTarget): Promise<DecodedStill> {
    return this.imageDecoder.decode(await this.stillUrl(media), signal, decodeTarget);
  }

  public async loadOriginal(media: Media, signal?: AbortSignal): Promise<HTMLImageElement> {
    const image = await this.loadImageFromEitherHost(await this.originalUrl(media), signal);

    await image.decode();
    return image;
  }

  public async fetchOriginal(media: Media): Promise<Blob> {
    const url = await this.originalUrl(media);
    const { fetch, fetchCrossOrigin } = this.dependencies;

    try {
      return await fetchRule34CdnBlob(fetch, url);
    } catch {
      return fetchRule34CdnBlob(fetchCrossOrigin, RULE34_CDN_URLS.wimg(url));
    }
  }

  public async probeDurationSeconds(media: Media): Promise<number> {
    return this.videoDurationProber.probeSeconds(await this.originalUrl(media));
  }

  private async loadImageFromEitherHost(url: string, signal?: AbortSignal): Promise<HTMLImageElement> {
    try {
      return await this.dependencies.loadImageElement(url, signal);
    } catch (error) {
      if (signal?.aborted === true) {
        throw error;
      }
      return this.dependencies.loadImageElement(RULE34_CDN_URLS.wimg(url), signal);
    }
  }

  private async extension({ locator, kind }: Media): Promise<Rule34CdnFileExtension> {
    const known = readRule34CdnLocator(locator).extension ?? KIND_EXTENSIONS[kind];
    return known ?? await this.extensionProber.probe(locator, kind) ?? FALLBACK_EXTENSION;
  }
}
