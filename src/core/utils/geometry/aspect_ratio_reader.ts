import { Size } from "@/core/utils/geometry/size";

export function readAspectRatio({ width, height }: Size): number {
  return width > 0 && height > 0 ? width / height : 1;
}
