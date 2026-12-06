import { SkeletonGrid, SkeletonGridClass, SkeletonGridProps } from "@/core/ui/post_grid/skeleton_grid";
import { describe, expect, onTestFinished, test } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { GridLayoutKind } from "@/core/ui/post_grid/grid_layout_kind";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { MemorySizeObserver } from "@/adapters/memory/ports/size_observer/memory_size_observer";
import POST_GRID_CSS from "@/core/ui/post_grid/post_grid.css?inline";
import { Signal } from "@/core/utils/reactive/signal";
import { Size } from "@/core/utils/geometry/size";
import { TileClass } from "@/core/ui/post_grid/tile/tile";
import { VirtualGridClass } from "@/core/ui/virtual_grid/virtual_grid";
import { expectClassesStyled } from "@/testing/css_utilities";

interface Setup {
  element: HTMLElement;
  dispose: () => void;
}

const GRID_SIZE = { width: 1_000, height: 0 };
const VIEWPORT_SIZE = { width: 1_000, height: 10_000 };

function setup({ sizes = [{ width: 4, height: 3 }, { width: 1, height: 2 }], layout = new Signal<GridLayoutKind>("column"),
  columnCount = new Signal(2), count = 50 }: Partial<Pick<SkeletonGridProps, "sizes" | "layout" | "columnCount" | "count">> = {}): Setup {
  const sizeObserver = new MemorySizeObserver();
  const scrollContainer = document.createElement("div");
  const { result: element, dispose } = render(document, () => (
    <SkeletonGrid
      sizes={sizes}
      layout={layout}
      columnCount={columnCount}
      count={count}
      scrollContainer={scrollContainer}
      sizeObserver={sizeObserver}
      scheduler={new MemoryScheduler()}
    />
  ));
  const grid = element.querySelector<HTMLElement>(`.${VirtualGridClass.root}`)!;

  onTestFinished(dispose);
  grid.getBoundingClientRect = (): DOMRect => ({ top: 0 }) as DOMRect;
  sizeObserver.resize(grid, GRID_SIZE);
  sizeObserver.resize(scrollContainer, VIEWPORT_SIZE);
  return { element, dispose };
}

function queryTiles(element: HTMLElement): HTMLElement[] {
  return [...element.querySelectorAll<HTMLElement>(`.${TileClass.root}`)];
}

function readCellWidths(element: HTMLElement): string[] {
  return [...element.querySelectorAll<HTMLElement>(`.${VirtualGridClass.cell}`)].map(cell => cell.style.width);
}

function createSquares(count: number): Size[] {
  return Array.from({ length: count }, () => ({ width: 1, height: 1 }));
}

describe("SkeletonGrid", () => {
  test("repeats the given sizes to fill count", () => {
    const sizes = [{ width: 4, height: 3 }, { width: 1, height: 2 }];
    const tiles = queryTiles(setup({ sizes, count: 5, layout: new Signal<GridLayoutKind>("flow") }).element);

    expect(tiles.map(tile => tile.style.getPropertyValue("--fsg-Tile-aspect-ratio"))).toEqual(["4 / 3", "1 / 2", "4 / 3", "1 / 2", "4 / 3"]);
  });

  test("draws nothing without sizes", () => {
    expect(queryTiles(setup({ sizes: [], count: 10 }).element)).toHaveLength(0);
  });

  test("draws at most 500 tiles", () => {
    expect(queryTiles(setup({ sizes: createSquares(60), count: 600, columnCount: new Signal(50) }).element)).toHaveLength(500);
  });

  test("draws count tiles", () => {
    expect(queryTiles(setup({ sizes: createSquares(60), count: 20 }).element)).toHaveLength(20);
  });

  test("lays its tiles out again when the layout or column count changes", () => {
    const layout = new Signal<GridLayoutKind>("column");
    const columnCount = new Signal(2);
    const { element } = setup({ sizes: createSquares(3), layout, columnCount });
    const widths = [readCellWidths(element)];

    columnCount.value = 3;
    widths.push(readCellWidths(element));
    layout.value = "flow";
    widths.push(readCellWidths(element));
    expect(new Set(widths.map(shownWidths => shownWidths.join())).size).toBe(3);
  });

  test("shapes its tiles like the given sizes for the flow layout to shrink them to", () => {
    const layout = new Signal<GridLayoutKind>("column");
    const { element } = setup({ layout, count: 2 });
    const ratios = queryTiles(element).map(tile => tile.style.getPropertyValue("--fsg-Tile-aspect-ratio"));
    const readLayout = (): string | undefined => element.querySelector<HTMLElement>(`.${VirtualGridClass.root}`)!.dataset.layout;
    const layouts = [readLayout()];

    layout.value = "flow";
    layouts.push(readLayout());
    expect({ ratios, layouts }).toEqual({ ratios: ["4 / 3", "1 / 2"], layouts: ["column", "flow"] });
  });

  test("staggers the pulse of neighboring tiles", () => {
    const steps = queryTiles(setup({ sizes: createSquares(4), count: 4 }).element)
      .map(tile => tile.style.getPropertyValue("--fsg-Tile-pulse-delay-step"));

    expect(steps).toEqual(["0", "1", "2", "3"]);
  });

  test("hides itself from assistive technology", () => {
    expect(setup().element.getAttribute("aria-hidden")).toBe("true");
  });

  test("stops following its signals once disposed", () => {
    const columnCount = new Signal(2);
    const { element, dispose } = setup({ sizes: createSquares(2), columnCount });
    const widths = readCellWidths(element);

    dispose();
    columnCount.value = 5;
    expect(readCellWidths(element)).toEqual(widths);
  });

  test("styles every class it sets", () => {
    expectClassesStyled(SkeletonGridClass, POST_GRID_CSS);
  });
});
