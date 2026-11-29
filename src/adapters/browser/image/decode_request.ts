import { DecodeTarget } from "@/core/boundary/ports/remote_media/decode_target";

export type DecodeRequest =
  | { readonly kind: "decode"; readonly id: number; readonly source: string | Blob; readonly target: DecodeTarget }
  | { readonly kind: "cancel"; readonly id: number };
