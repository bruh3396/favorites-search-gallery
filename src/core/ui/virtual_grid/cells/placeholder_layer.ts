import { GridLayout } from "@/core/ui/virtual_grid/layout/grid_layout";
import { SVG_NAMESPACE } from "@/core/ui/svg/svg_namespace";
import { findVisibleRange } from "@/core/ui/virtual_grid/viewport/visible_range_finder";

export const PlaceholderLayerClass = {
  root: "fsg-PlaceholderLayer",
  chunk: "fsg-PlaceholderLayer-chunk"
} as const;

const CHUNK_HEIGHT = 2_000;
const REACH = 2_000;

export class PlaceholderLayer {
  public readonly element: HTMLElement;
  readonly #chunks = new Map<number, SVGSVGElement>();
  #drawnGridLayout: GridLayout | undefined;

  constructor(ownerDocument: Document) {
    this.element = ownerDocument.createElement("div");
    this.element.className = PlaceholderLayerClass.root;
  }

  public draw(gridLayout: GridLayout, viewportTop: number, viewportHeight: number): void {
    if (gridLayout !== this.#drawnGridLayout) {
      this.#drawnGridLayout = gridLayout;
      this.#chunks.forEach(chunk => chunk.remove());
      this.#chunks.clear();
    }
    const firstChunkIndex = Math.floor(Math.max(0, viewportTop - REACH) / CHUNK_HEIGHT);
    const lastChunkIndex = Math.floor((viewportTop + viewportHeight + REACH) / CHUNK_HEIGHT);

    for (const [chunkIndex, chunk] of this.#chunks) {
      if (chunkIndex < firstChunkIndex - 1 || chunkIndex > lastChunkIndex + 1) {
        chunk.remove();
        this.#chunks.delete(chunkIndex);
      }
    }

    for (let chunkIndex = firstChunkIndex; chunkIndex <= lastChunkIndex && chunkIndex * CHUNK_HEIGHT < gridLayout.height; chunkIndex += 1) {
      if (!this.#chunks.has(chunkIndex)) {
        const chunk = this.#createChunk(gridLayout, chunkIndex);

        this.#chunks.set(chunkIndex, chunk);
        this.element.append(chunk);
      }
    }
  }

  #createChunk(gridLayout: GridLayout, chunkIndex: number): SVGSVGElement {
    const ownerDocument = this.element.ownerDocument;
    const chunkTop = chunkIndex * CHUNK_HEIGHT;
    const chunk = ownerDocument.createElementNS(SVG_NAMESPACE, "svg");
    const { start, end } = findVisibleRange(gridLayout, chunkTop, chunkTop + CHUNK_HEIGHT);

    chunk.classList.add(PlaceholderLayerClass.chunk);
    chunk.style.top = `${chunkTop}px`;
    chunk.style.height = `${CHUNK_HEIGHT}px`;

    for (let index = start; index < end; index += 1) {
      if (gridLayout.tops[index] + gridLayout.heights[index] > chunkTop) {
        const rect = ownerDocument.createElementNS(SVG_NAMESPACE, "rect");

        rect.setAttribute("x", String(gridLayout.lefts[index]));
        rect.setAttribute("y", String(gridLayout.tops[index] - chunkTop));
        rect.setAttribute("width", String(gridLayout.widths[index]));
        rect.setAttribute("height", String(gridLayout.heights[index]));
        chunk.append(rect);
      }
    }
    return chunk;
  }
}
