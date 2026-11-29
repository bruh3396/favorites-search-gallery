import { DecodeTarget } from "@/core/boundary/ports/remote_media/decode_target";
import { DecodedStill } from "@/core/boundary/ports/remote_media/decoded_still";
import { Media } from "@/core/domain/media/media";

export interface RemoteMedia {
  resolveMedia: (media: Media) => Promise<Media>;
  resolvePreviewUrl: (media: Media) => string;
  resolveOriginalUrl: (media: Media) => Promise<string>;
  decodeStill: (media: Media, signal: AbortSignal, decodeTarget: DecodeTarget) => Promise<DecodedStill>;
  loadOriginal: (media: Media, signal?: AbortSignal) => Promise<HTMLImageElement>;
  fetchOriginal: (media: Media) => Promise<Blob>;
  probeDurationSeconds: (media: Media) => Promise<number>;
}
