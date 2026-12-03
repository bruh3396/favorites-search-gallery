import { DEFAULT_RULE34_CDN_IMAGE_DECODER_CONFIGURATION, Rule34CdnImageDecoder, Rule34CdnImageDecoderDependencies } from "@/adapters/rule34_cdn/client/rule34_cdn_image_decoder";
import { Rule34CdnFileExtension, isRule34CdnFileExtension } from "@/adapters/rule34_cdn/client/rule34_cdn_file_extension";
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
    const { fetch, fetchCrossOrigin, scheduler, decodeBitmap, decodeInWorker, isHotlinked, markHotlinked } = dependencies;

    this.extensionProber = new Rule34CdnExtensionProber({ fetch, scheduler });
    this.videoDurationProber = new Rule34CdnVideoDurationProber({ scheduler });
    this.imageDecoder = new Rule34CdnImageDecoder(DEFAULT_RULE34_CDN_IMAGE_DECODER_CONFIGURATION, {
      fetch, fetchCrossOrigin, decodeBitmap, decodeInWorker, isHotlinked, markHotlinked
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

  // Correcting the tag guess is off for now: the probe turned post list videos into their jpg stills
  public resolveMedia(media: Media): Promise<Media> {
    return Promise.resolve(media);
  }

  public previewUrl(media: Media): string {
    return RULE34_CDN_URLS.preview(media.locator);
  }

  public stillFileUrl(media: Media): Promise<string> {
    return media.kind === "video" ? Promise.resolve(RULE34_CDN_URLS.file(media.locator, "jpg")) : this.fileUrl(media);
  }

  public async displayUrl(media: Media): Promise<string> {
    const rule34CdnFileExtension = await this.extension(media);
    const url = RULE34_CDN_URLS.file(media.locator, rule34CdnFileExtension);
    return rule34CdnFileExtension === "mp4" ? url : RULE34_CDN_URLS.wimg(url);
  }

  public async decodeStill(media: Media, signal: AbortSignal, decodeTarget: DecodeTarget): Promise<DecodedStill> {
    return this.imageDecoder.decode(await this.stillFileUrl(media), signal, decodeTarget);
  }

  public async loadOriginal(media: Media, signal?: AbortSignal): Promise<HTMLImageElement> {
    const image = await this.dependencies.loadImageElement(await this.displayUrl(media), signal);

    await image.decode();
    return image;
  }

  public async fetchOriginal(media: Media): Promise<File> {
    const rule34CdnFileExtension = await this.extension(media);
    const url = RULE34_CDN_URLS.file(media.locator, rule34CdnFileExtension);
    const { fetch, fetchCrossOrigin } = this.dependencies;
    const blob = await fetchRule34CdnBlob(fetch, url).catch(() => fetchRule34CdnBlob(fetchCrossOrigin, RULE34_CDN_URLS.wimg(url)));
    return new File([blob], `${readRule34CdnLocator(media.locator).stem}.${rule34CdnFileExtension}`, { type: blob.type });
  }

  public async probeDurationSeconds(media: Media): Promise<number> {
    return this.videoDurationProber.probeSeconds(await this.fileUrl(media));
  }

  private async fileUrl(media: Media): Promise<string> {
    return RULE34_CDN_URLS.file(media.locator, await this.extension(media));
  }

  private async extension({ locator, kind }: Media): Promise<Rule34CdnFileExtension> {
    const known = readRule34CdnLocator(locator).extension ?? KIND_EXTENSIONS[kind];
    return known ?? await this.extensionProber.probe(locator, kind) ?? FALLBACK_EXTENSION;
  }
}
