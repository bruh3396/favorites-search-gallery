import { Size } from "@/core/utils/geometry/size";

export interface DecodedStill {
  readonly bitmap: ImageBitmap;
  readonly intrinsicSize: Size;
}
