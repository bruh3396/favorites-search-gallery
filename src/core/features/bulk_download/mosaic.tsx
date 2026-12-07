import { MosaicItem, groupMosaicItems } from "@/core/features/bulk_download/mosaic_item";
import { Readable, effect } from "@/core/utils/reactive/signal";
import { Scheduler } from "@/core/boundary/ports/scheduler/scheduler";
import { Viewport } from "@/core/boundary/ports/viewport/viewport";
import { computeMosaicLayout } from "@/core/features/bulk_download/mosaic_layout";
import { h } from "@/core/ui/h/h";
import { onCleanup } from "@/core/utils/reactive/scope";

export const MosaicClass = {
  root: "fsg-Mosaic"
} as const;

const ODD_BAND_ALPHA = 0.6;

export interface MosaicProps<Tone extends string> {
  items: Readable<readonly MosaicItem<Tone>[]>;
  tones: readonly Tone[];
  maxHeight: number;
  scheduler: Pick<Scheduler, "requestFrame">;
  viewport: Pick<Viewport, "readDevicePixelRatio">;
  onItemsPerCellChange: (itemsPerCell: number) => void;
}

export function Mosaic<Tone extends string>({ items, tones, maxHeight, scheduler, viewport, onItemsPerCellChange }: MosaicProps<Tone>): HTMLElement {
  const canvas = <canvas className={MosaicClass.root} /> as HTMLCanvasElement;
  const ownerWindow = canvas.ownerDocument.defaultView;
  let cancelFrame: (() => void) | null = null;
  let reportedItemsPerCell: number | null = null;

  const draw = (): void => {
    cancelFrame = null;
    const currentItems = items.peek();
    const width = canvas.clientWidth;
    const mosaicLayout = computeMosaicLayout(currentItems.length, width, maxHeight);
    const height = Math.max(0, (mosaicLayout.rowCount * mosaicLayout.cellStep) - (mosaicLayout.cellStep - mosaicLayout.cellSize));
    const pixelRatio = viewport.readDevicePixelRatio();

    if (mosaicLayout.itemsPerCell !== reportedItemsPerCell) {
      reportedItemsPerCell = mosaicLayout.itemsPerCell;
      onItemsPerCellChange(mosaicLayout.itemsPerCell);
    }
    canvas.style.height = `${height}px`;
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    const context = ownerWindow === null ? null : canvas.getContext("2d");

    if (context === null || ownerWindow === null) {
      return;
    }
    const toneColors = new Map(tones.map(tone => [tone, resolveToneColor(canvas, ownerWindow, tone)]));

    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    groupMosaicItems(currentItems, mosaicLayout.itemsPerCell, tones).forEach((mosaicItem, index) => {
      context.globalAlpha = mosaicItem.band !== null && mosaicItem.band % 2 === 1 ? ODD_BAND_ALPHA : 1;
      context.fillStyle = toneColors.get(mosaicItem.tone) ?? "";
      context.fillRect(
        (index % mosaicLayout.columnCount) * mosaicLayout.cellStep,
        Math.floor(index / mosaicLayout.columnCount) * mosaicLayout.cellStep,
        mosaicLayout.cellSize,
        mosaicLayout.cellSize
      );
    });
  };
  const requestDraw = (): void => {
    cancelFrame ??= scheduler.requestFrame(draw);
  };

  effect(() => {
    void items.value;
    requestDraw();
  });
  ownerWindow?.addEventListener("resize", requestDraw);
  onCleanup(() => {
    ownerWindow?.removeEventListener("resize", requestDraw);
    cancelFrame?.();
  });
  return canvas;
}

function resolveToneColor(canvas: HTMLCanvasElement, ownerWindow: Window, tone: string): string {
  canvas.style.color = `var(--fsg-Mosaic-${tone}-color)`;
  return ownerWindow.getComputedStyle(canvas).color;
}
