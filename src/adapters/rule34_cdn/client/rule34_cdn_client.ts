import { Rule34CdnFileExtension, isRule34CdnFileExtension } from "@/adapters/rule34_cdn/client/rule34_cdn_file_extension";
import { Rule34CdnImageDecoder, Rule34CdnImageDecoderConfiguration, Rule34CdnImageDecoderDependencies } from "@/adapters/rule34_cdn/client/rule34_cdn_image_decoder";
import { Rule34CdnPreviewAspectRatioProber, Rule34CdnPreviewAspectRatioProberConfiguration } from "@/adapters/rule34_cdn/client/rule34_cdn_preview_aspect_ratio_prober";
import { DecodeTarget } from "@/core/boundary/ports/remote_media/decode_target";
import { DecodedImage } from "@/core/boundary/ports/remote_media/decoded_image";
import { Media } from "@/core/domain/media/media";
import { MediaKind } from "@/core/domain/media/media_kind";
import { RULE34_CDN_URLS } from "@/adapters/rule34_cdn/client/rule34_cdn_urls";
import { Rule34CdnExtensionProber } from "@/adapters/rule34_cdn/client/rule34_cdn_extension_prober";
import { Rule34CdnFetch } from "@/adapters/rule34_cdn/client/rule34_cdn_fetch";
import { Rule34CdnVideoDurationProber } from "@/adapters/rule34_cdn/client/rule34_cdn_video_duration_prober";
import { Scheduler } from "@/core/boundary/ports/scheduler/scheduler";
import { fetchRule34CdnBlob } from "@/adapters/rule34_cdn/client/rule34_cdn_blob_fetcher";
import { mintRule34CdnMedia } from "@/adapters/rule34_cdn/client/rule34_cdn_media_minter";
import { parseRule34CdnFileUrl } from "@/adapters/rule34_cdn/client/rule34_cdn_file_url_parser";
import { readRule34CdnLocator } from "@/adapters/rule34_cdn/client/rule34_cdn_locator";

export interface Rule34CdnClientConfiguration {
  readonly rule34CdnImageDecoderConfiguration: Rule34CdnImageDecoderConfiguration;
  readonly rule34CdnPreviewAspectRatioProberConfiguration: Rule34CdnPreviewAspectRatioProberConfiguration;
}

export interface Rule34CdnClientDependencies extends Rule34CdnImageDecoderDependencies {
  scheduler: Scheduler;
  fetchVideo: Rule34CdnFetch;
}

const KIND_EXTENSIONS: Record<MediaKind, Rule34CdnFileExtension | null> = { image: null, video: "mp4", gif: "gif" };
const FALLBACK_EXTENSION: Rule34CdnFileExtension = "jpg";

export class Rule34CdnClient {
  private readonly extensionProber: Rule34CdnExtensionProber;
  private readonly videoDurationProber: Rule34CdnVideoDurationProber;
  private readonly previewAspectRatioProber: Rule34CdnPreviewAspectRatioProber;
  private readonly imageDecoder: Rule34CdnImageDecoder;

  constructor(configuration: Rule34CdnClientConfiguration, private readonly dependencies: Rule34CdnClientDependencies) {
    const { fetch, loadImageElement, scheduler, decodeBitmap, decodeInWorker } = dependencies;

    this.extensionProber = new Rule34CdnExtensionProber({ fetch, scheduler });
    this.videoDurationProber = new Rule34CdnVideoDurationProber({ scheduler });
    this.previewAspectRatioProber = new Rule34CdnPreviewAspectRatioProber(configuration.rule34CdnPreviewAspectRatioProberConfiguration, {
      scheduler, loadImageElement
    });
    this.imageDecoder = new Rule34CdnImageDecoder(configuration.rule34CdnImageDecoderConfiguration, {
      fetch, loadImageElement, scheduler, decodeBitmap, decodeInWorker
    });
  }

  public mintMediaFromUrl({ url, tags }: { url: string; tags: string }): Media | null {
    const rule34CdnLocator = parseRule34CdnFileUrl(url);
    return rule34CdnLocator === null ? null : mintRule34CdnMedia({ rule34CdnLocator, tags });
  }

  public mintMediaFromParts({ directory, stem, extension, tags }: { directory: number; stem: string; extension: string; tags: string }): Media {
    const rule34CdnLocator = { directory: String(directory), stem, extension: isRule34CdnFileExtension(extension) ? extension : null };
    return mintRule34CdnMedia({ rule34CdnLocator, tags });
  }

  // Correcting the tag guess is off for now: the probe turned post list videos into their jpg images
  public resolveMedia(media: Media): Promise<Media> {
    return Promise.resolve(media);
  }

  public previewUrl(media: Media): string {
    return RULE34_CDN_URLS.preview(media.locator);
  }

  public imageFileUrl(media: Media): Promise<string> {
    return media.kind === "video" ? Promise.resolve(RULE34_CDN_URLS.file(media.locator, "jpg")) : this.fileUrl(media);
  }

  public async displayUrl(media: Media): Promise<string> {
    const rule34CdnFileExtension = await this.extension(media);
    const url = RULE34_CDN_URLS.file(media.locator, rule34CdnFileExtension);
    return rule34CdnFileExtension === "mp4" ? url : RULE34_CDN_URLS.wimg(url);
  }

  public async decodeImage(media: Media, signal: AbortSignal, decodeTarget: DecodeTarget): Promise<DecodedImage> {
    return this.imageDecoder.decode(await this.imageFileUrl(media), signal, decodeTarget);
  }

  public async loadOriginal(media: Media, signal?: AbortSignal): Promise<HTMLImageElement> {
    const image = await this.dependencies.loadImageElement(await this.displayUrl(media), signal);

    await image.decode();
    return image;
  }

  public async fetchOriginal(media: Media, signal?: AbortSignal): Promise<File> {
    const rule34CdnFileExtension = await this.extension(media);
    const url = RULE34_CDN_URLS.file(media.locator, rule34CdnFileExtension);
    const fetch = rule34CdnFileExtension === "mp4" ? this.dependencies.fetchVideo : this.dependencies.fetch;
    const blob = await fetchRule34CdnBlob(fetch, url, { signal });
    return new File([blob], `${readRule34CdnLocator(media.locator).stem}.${rule34CdnFileExtension}`, { type: blob.type });
  }

  public async probeDurationSeconds(media: Media): Promise<number> {
    return this.videoDurationProber.probeSeconds(await this.fileUrl(media));
  }

  public probePreviewAspectRatio(media: Media): Promise<number> {
    return this.previewAspectRatioProber.probe(this.previewUrl(media));
  }

  private async fileUrl(media: Media): Promise<string> {
    return RULE34_CDN_URLS.file(media.locator, await this.extension(media));
  }

  private async extension({ locator, kind }: Media): Promise<Rule34CdnFileExtension> {
    const known = readRule34CdnLocator(locator).extension ?? KIND_EXTENSIONS[kind];
    return known ?? await this.extensionProber.probe(locator, kind) ?? FALLBACK_EXTENSION;
  }
}
