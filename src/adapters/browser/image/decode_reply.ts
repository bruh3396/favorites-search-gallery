import { DecodedImage } from "@/core/boundary/ports/remote_media/decoded_image";

export type DecodeReply =
  | { readonly id: number; readonly decodedImage: DecodedImage }
  | { readonly id: number; readonly error: string; readonly status?: number };
