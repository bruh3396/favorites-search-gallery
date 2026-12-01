import { Size } from "@/core/utils/geometry/size";

export function containSize(size: Size, boxSize: Size): Size {
  const scale = Math.min(1, boxSize.width / size.width, boxSize.height / size.height);
  return { width: Math.max(1, Math.round(size.width * scale)), height: Math.max(1, Math.round(size.height * scale)) };
}
