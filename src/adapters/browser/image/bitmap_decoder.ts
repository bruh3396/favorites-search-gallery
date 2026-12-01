import { DecodeTarget } from "@/core/boundary/ports/remote_media/decode_target";
import { DecodedStill } from "@/core/boundary/ports/remote_media/decoded_still";
import { Rect } from "@/core/utils/geometry/rect";
import { Size } from "@/core/utils/geometry/size";
import { containSize } from "@/core/utils/geometry/contain_size";

export async function decodeBitmap(source: ImageBitmapSource, decodeTarget: DecodeTarget): Promise<DecodedStill> {
  const fullBitmap = await createImageBitmap(source);
  const intrinsicSize = { width: fullBitmap.width, height: fullBitmap.height };
  const { cropRect, resizeSize } = fitSizes(intrinsicSize, decodeTarget);

  if (isWhole(cropRect, intrinsicSize) && isWhole(resizeSize, cropRect)) {
    return { bitmap: fullBitmap, intrinsicSize };
  }

  try {
    const bitmap = await createImageBitmap(fullBitmap, cropRect.x, cropRect.y, cropRect.width, cropRect.height, {
      resizeWidth: resizeSize.width,
      resizeHeight: resizeSize.height,
      resizeQuality: decodeTarget.resizeQuality
    });
    return { bitmap, intrinsicSize };
  } finally {
    fullBitmap.close();
  }
}

function fitSizes(intrinsicSize: Size, { size: targetSize, objectFit }: DecodeTarget): { cropRect: Rect; resizeSize: Size } {
  const cropRect = objectFit === "cover" ? cropCenter(intrinsicSize, targetSize) : { x: 0, y: 0, ...intrinsicSize };
  return { cropRect, resizeSize: containSize(cropRect, targetSize) };
}

function isWhole(size: Size, fullSize: Size): boolean {
  return size.width === fullSize.width && size.height === fullSize.height;
}

function cropCenter(intrinsicSize: Size, targetSize: Size): Rect {
  const targetAspectRatio = targetSize.width / targetSize.height;
  const width = Math.min(intrinsicSize.width, intrinsicSize.height * targetAspectRatio);
  const height = Math.min(intrinsicSize.height, intrinsicSize.width / targetAspectRatio);
  return {
    x: Math.round((intrinsicSize.width - width) / 2),
    y: Math.round((intrinsicSize.height - height) / 2),
    width: Math.round(width),
    height: Math.round(height)
  };
}
