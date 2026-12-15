import { TileGrid, TileGridClass } from "@/core/ui/components/mobile/tile_grid/tile_grid";
import { describe, expect, test } from "vitest";
import { h, render } from "@/core/ui/h/h";
import TILE_GRID_CSS from "@/core/ui/components/mobile/tile_grid/tile_grid.css?inline";
import { expectClassesStyled } from "@/testing/css_utilities";

describe("TileGrid", () => {
  test("holds its tiles", () => {
    const { result } = render(document, () => <TileGrid>{[<button>Layout</button>, <button>Quality</button>]}</TileGrid>);

    expect([...result.querySelectorAll("button")].map(button => button.textContent)).toEqual(["Layout", "Quality"]);
  });

  test("styles every class it sets", () => {
    expectClassesStyled(TileGridClass, TILE_GRID_CSS);
  });
});
