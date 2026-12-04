import { Size } from "@/core/utils/geometry/size";

const DECODE_WIDTHS = [256, 384, 512, 768, 1_024, 1_536, 2_048, 3_072] as const;
const MAX_DECODE_WIDTH = DECODE_WIDTHS[DECODE_WIDTHS.length - 1];
const MIN_DECODE_WIDTH = 100;

interface DecodeWidthInputs {
  readonly tileWidth: number;
  readonly pixelRatio: number;
  readonly size: Size;
  readonly oversample: number;
}

export function pickDecodeWidth({ tileWidth, pixelRatio, size, oversample }: DecodeWidthInputs): number {
  const shownWidth = Math.round(tileWidth * pixelRatio);

  if (shownWidth <= MIN_DECODE_WIDTH) {
    return 0;
  }
  const listedWidth = DECODE_WIDTHS.find(decodeWidth => decodeWidth >= shownWidth * oversample) ?? MAX_DECODE_WIDTH;
  return Math.min(listedWidth, size.width > 0 ? size.width : Infinity);
}
