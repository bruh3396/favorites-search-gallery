import { DecodedStill } from "@/core/boundary/ports/remote_media/decoded_still";

export type DecodeReply =
  | { readonly id: number; readonly decodedStill: DecodedStill }
  | { readonly id: number; readonly error: string };
