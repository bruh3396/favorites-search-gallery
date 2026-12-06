import { DecodeTarget } from "@/core/boundary/ports/remote_media/decode_target";
import { DecodedImage } from "@/core/boundary/ports/remote_media/decoded_image";
import { Media } from "@/core/domain/media/media";
import { RemoteMedia } from "@/core/boundary/ports/remote_media/remote_media";
import { Rule34CdnClient } from "@/adapters/rule34_cdn/client/rule34_cdn_client";

export class Rule34CdnRemoteMedia implements RemoteMedia {
  constructor(private readonly rule34CdnClient: Pick<Rule34CdnClient,
    "resolveMedia" | "previewUrl" | "displayUrl" | "decodeImage" | "loadOriginal" | "fetchOriginal" | "probeDurationSeconds" | "probePreviewAspectRatio">) { }

  public resolveMedia(media: Media): Promise<Media> {
    return this.rule34CdnClient.resolveMedia(media);
  }

  public resolvePreviewUrl(media: Media): string {
    return this.rule34CdnClient.previewUrl(media);
  }

  public resolveOriginalUrl(media: Media): Promise<string> {
    return this.rule34CdnClient.displayUrl(media);
  }

  public decodeImage(media: Media, signal: AbortSignal, decodeTarget: DecodeTarget): Promise<DecodedImage> {
    return this.rule34CdnClient.decodeImage(media, signal, decodeTarget);
  }

  public loadOriginal(media: Media, signal?: AbortSignal): Promise<HTMLImageElement> {
    return this.rule34CdnClient.loadOriginal(media, signal);
  }

  public fetchOriginal(media: Media, signal?: AbortSignal): Promise<File> {
    return this.rule34CdnClient.fetchOriginal(media, signal);
  }

  public probeDurationSeconds(media: Media): Promise<number> {
    return this.rule34CdnClient.probeDurationSeconds(media);
  }

  public probePreviewAspectRatio(media: Media): Promise<number> {
    return this.rule34CdnClient.probePreviewAspectRatio(media);
  }
}
