import { Size } from "@/core/utils/geometry/size";

export interface DecodedImage {
  readonly bitmap: ImageBitmap;
  readonly intrinsicSize: Size;
}
