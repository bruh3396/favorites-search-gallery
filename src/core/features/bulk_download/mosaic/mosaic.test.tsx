import { Mosaic, MosaicClass } from "@/core/features/bulk_download/mosaic/mosaic";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import MOSAIC_CSS from "@/core/features/bulk_download/mosaic/mosaic.css?inline";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { MemoryViewport } from "@/adapters/memory/ports/viewport/memory_viewport";
import { MosaicItem } from "@/core/features/bulk_download/mosaic/mosaic_item";
import { Signal } from "@/core/utils/reactive/signal";
import { expectClassesStyled } from "@/testing/css_utilities";

type Tone = "a" | "b";

interface Setup {
  element: HTMLElement;
  dispose: () => void;
  items: Signal<readonly MosaicItem<Tone>[]>;
  scheduler: MemoryScheduler;
  onItemsPerCellChange: ReturnType<typeof vi.fn>;
}

function createItems(count: number): MosaicItem<Tone>[] {
  return Array.from({ length: count }, () => ({ tone: "a", band: 0 }));
}

interface PaintedCell {
  readonly fillStyle: string;
  readonly globalAlpha: number;
  readonly rect: readonly number[];
}

function stubCanvasContext(): PaintedCell[] {
  const paintedCells: PaintedCell[] = [];
  const context = {
    fillStyle: "",
    globalAlpha: 1,
    setTransform: vi.fn(),
    fillRect: (...rect: number[]): void => {
      paintedCells.push({ fillStyle: context.fillStyle, globalAlpha: context.globalAlpha, rect });
    }
  };

  vi.mocked(HTMLCanvasElement.prototype.getContext).mockReturnValue(context as unknown as CanvasRenderingContext2D);
  return paintedCells;
}

interface SetupOptions {
  tones?: readonly Tone[];
  ownerDocument?: Document;
}

function setup(initialItems: number | readonly MosaicItem<Tone>[], { tones = ["a", "b"], ownerDocument = document }: SetupOptions = {}): Setup {
  const items = new Signal<readonly MosaicItem<Tone>[]>(typeof initialItems === "number" ? createItems(initialItems) : initialItems);
  const scheduler = new MemoryScheduler();
  const onItemsPerCellChange = vi.fn();
  const { result: element, dispose } = render(ownerDocument, () => (
    <Mosaic<Tone>
      items={items}
      tones={tones}
      maxHeight={240}
      scheduler={scheduler}
      viewport={new MemoryViewport()}
      onItemsPerCellChange={onItemsPerCellChange}
    />
  ));

  ownerDocument.body.append(element);
  return { element, dispose, items, scheduler, onItemsPerCellChange };
}

function setWidth(element: HTMLElement, width: number): void {
  Object.defineProperty(element, "clientWidth", { configurable: true, value: width });
}

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
  document.documentElement.removeAttribute("style");
});

describe("Mosaic", () => {
  test("reports how many items a cell holds on its first frame", () => {
    const { element, scheduler, onItemsPerCellChange } = setup(120);

    setWidth(element, 0);
    expect(onItemsPerCellChange).not.toHaveBeenCalled();
    scheduler.runFrame();
    expect(onItemsPerCellChange).toHaveBeenCalledExactlyOnceWith(2);
  });

  test("reports again only when a resize changes the items per cell", () => {
    const { element, scheduler, onItemsPerCellChange } = setup(120);

    setWidth(element, 0);
    scheduler.runFrame();
    window.dispatchEvent(new Event("resize"));
    scheduler.runFrame();
    expect(onItemsPerCellChange).toHaveBeenCalledOnce();
    setWidth(element, 39);
    window.dispatchEvent(new Event("resize"));
    scheduler.runFrame();
    expect(onItemsPerCellChange).toHaveBeenLastCalledWith(1);
  });

  test("draws once per frame however many times its items change", () => {
    const { items, scheduler } = setup(10);
    const getContext = vi.mocked(HTMLCanvasElement.prototype.getContext);

    scheduler.runFrame();
    getContext.mockClear();
    items.value = createItems(10);
    items.value = createItems(10);
    scheduler.runFrame();
    expect(getContext).toHaveBeenCalledOnce();
  });

  test("stops drawing once disposed", () => {
    const { element, dispose, scheduler, onItemsPerCellChange } = setup(120);

    setWidth(element, 0);
    dispose();
    window.dispatchEvent(new Event("resize"));
    scheduler.runFrame();
    expect(onItemsPerCellChange).not.toHaveBeenCalled();
  });

  test("paints each cell in its tone's color, dimming odd bands", () => {
    const paintedCells = stubCanvasContext();

    document.documentElement.style.setProperty("--fsg-Mosaic-a-color", "rgb(1, 2, 3)");
    document.documentElement.style.setProperty("--fsg-Mosaic-b-color", "rgb(4, 5, 6)");
    const { element, scheduler } = setup([{ tone: "a", band: 0 }, { tone: "b", band: 1 }]);

    setWidth(element, 39);
    scheduler.runFrame();
    expect(paintedCells).toEqual([
      { fillStyle: "rgb(1, 2, 3)", globalAlpha: 1, rect: [0, 0, 3, 3] },
      { fillStyle: "rgb(4, 5, 6)", globalAlpha: 0.6, rect: [4, 0, 3, 3] }
    ]);
  });

  test("paints a cell with no band undimmed", () => {
    const paintedCells = stubCanvasContext();
    const { element, scheduler } = setup([{ tone: "a", band: null }]);

    setWidth(element, 39);
    scheduler.runFrame();
    expect(paintedCells.map(paintedCell => paintedCell.globalAlpha)).toEqual([1]);
  });

  test("paints a tone missing from the priority list without a color", () => {
    const paintedCells = stubCanvasContext();
    const { element, scheduler } = setup([{ tone: "b", band: 0 }], { tones: ["a"] });

    setWidth(element, 39);
    scheduler.runFrame();
    expect(paintedCells.map(paintedCell => paintedCell.fillStyle)).toEqual([""]);
  });

  test("lays out, but never paints, in a document without a window", () => {
    const getContext = vi.mocked(HTMLCanvasElement.prototype.getContext);
    const { scheduler, onItemsPerCellChange } = setup(10, { ownerDocument: document.implementation.createHTMLDocument() });

    scheduler.runFrame();
    expect(onItemsPerCellChange).toHaveBeenCalledOnce();
    expect(getContext).not.toHaveBeenCalled();
  });

  test("styles every class it sets", () => {
    expectClassesStyled(MosaicClass, MOSAIC_CSS);
  });
});
