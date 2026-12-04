import { SkeletonGrid, SkeletonGridClass, SkeletonGridProps } from "@/core/ui/post_grid/skeleton_grid";
import { describe, expect, test } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { GridLayoutKind } from "@/core/ui/post_grid/grid_layout_kind";
import { LegacyGridTilerClass } from "@/core/ui/post_grid/legacy/legacy_grid_tiler";
import { LegacyPostGridClass } from "@/core/ui/post_grid/legacy/legacy_post_grid";
import POST_GRID_CSS from "@/core/ui/post_grid/post_grid.css?inline";
import { Scoped } from "@/core/utils/reactive/scope";
import { Signal } from "@/core/utils/reactive/signal";
import { Size } from "@/core/utils/geometry/size";
import { TileClass } from "@/core/ui/post_grid/tile/tile";
import { expectClassesStyled } from "@/testing/css_utilities";

function setup({ sizes = [{ width: 4, height: 3 }, { width: 1, height: 2 }], layout = new Signal<GridLayoutKind>("grid"),
  columnCount = new Signal(2), count = 50 }: Partial<SkeletonGridProps> = {}): Scoped<HTMLElement> {
  return render(document, () => <SkeletonGrid sizes={sizes} layout={layout} columnCount={columnCount} count={count} />);
}

function createSquares(count: number): Size[] {
  return Array.from({ length: count }, () => ({ width: 1, height: 1 }));
}

describe("SkeletonGrid", () => {
  test("draws a post grid of tiles shaped like the given sizes", () => {
    const { result: element } = setup();
    const tiles = [...element.querySelectorAll<HTMLElement>(`.${TileClass.root}`)];

    expect(element.classList.contains(LegacyPostGridClass.root)).toBe(true);
    expect(tiles.map(tile => tile.style.getPropertyValue("--fsg-Tile-aspect-ratio"))).toEqual(["4 / 3", "1 / 2"]);
  });

  test("draws at most 50 tiles", () => {
    const { result: element } = setup({ sizes: createSquares(60), count: 100 });

    expect(element.querySelectorAll(`.${TileClass.root}`)).toHaveLength(50);
  });

  test("draws count tiles", () => {
    const { result: element } = setup({ sizes: createSquares(60), count: 20 });

    expect(element.querySelectorAll(`.${TileClass.root}`)).toHaveLength(20);
  });

  test("tiles again when the layout or column count changes", () => {
    const layout = new Signal<GridLayoutKind>("grid");
    const columnCount = new Signal(2);
    const { result: element } = setup({ sizes: createSquares(6), layout, columnCount });

    layout.value = "column";
    expect(element.querySelectorAll(`.${LegacyGridTilerClass.column}`)).toHaveLength(2);
    columnCount.value = 3;
    expect(element.querySelectorAll(`.${LegacyGridTilerClass.column}`)).toHaveLength(3);
    expect(element.style.getPropertyValue("--fsg-LegacyGridTiler-columnCount")).toBe("3");
  });

  test("hides itself from assistive technology", () => {
    const { result: element } = setup();

    expect(element.getAttribute("aria-hidden")).toBe("true");
  });

  test("stops following its signals once disposed", () => {
    const columnCount = new Signal(2);
    const { result: element, dispose } = setup({ columnCount });

    dispose();
    columnCount.value = 5;
    expect(element.style.getPropertyValue("--fsg-LegacyGridTiler-columnCount")).toBe("2");
  });

  test("styles every class it sets", () => {
    expectClassesStyled(SkeletonGridClass, POST_GRID_CSS);
  });
});
