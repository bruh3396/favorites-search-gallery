import { ObjectFit } from "@/core/utils/geometry/object_fit";
import { Size } from "@/core/utils/geometry/size";

export interface DecodeTarget {
  readonly size: Size;
  readonly objectFit: ObjectFit;
  readonly resizeQuality: ResizeQuality;
}
