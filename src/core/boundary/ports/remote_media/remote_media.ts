import { DecodeTarget } from "@/core/boundary/ports/remote_media/decode_target";
import { DecodedImage } from "@/core/boundary/ports/remote_media/decoded_image";
import { Media } from "@/core/domain/media/media";

export interface RemoteMedia {
  resolveMedia: (media: Media) => Promise<Media>;
  resolvePreviewUrl: (media: Media) => string;
  resolveOriginalUrl: (media: Media) => Promise<string>;
  decodeImage: (media: Media, signal: AbortSignal, decodeTarget: DecodeTarget) => Promise<DecodedImage>;
  loadOriginal: (media: Media, signal?: AbortSignal) => Promise<HTMLImageElement>;
  fetchOriginal: (media: Media, signal?: AbortSignal) => Promise<File>;
  probeDurationSeconds: (media: Media) => Promise<number>;
  probePreviewAspectRatio: (media: Media) => Promise<number>;
}
