import { Size } from "@/core/utils/geometry/size";

export function readAspectRatio({ width, height }: Size): number | undefined {
  return width > 0 && height > 0 ? width / height : undefined;
}
