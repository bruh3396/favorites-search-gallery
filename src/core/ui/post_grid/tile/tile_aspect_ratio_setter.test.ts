import { describe, expect, test } from "vitest";
import { setTileAspectRatio } from "@/core/ui/post_grid/tile/tile_aspect_ratio_setter";

function readAspectRatio(root: HTMLElement): string {
  return root.style.getPropertyValue("--fsg-Tile-aspect-ratio");
}

describe("setTileAspectRatio", () => {
  test("shapes the tile from an aspect ratio", () => {
    const root = document.createElement("div");

    setTileAspectRatio(root, 1.5);
    expect(readAspectRatio(root)).toBe("1.5");
  });

  test("leaves the shape to the stylesheet while the aspect ratio is unknown", () => {
    const root = document.createElement("div");

    setTileAspectRatio(root, undefined);
    expect(readAspectRatio(root)).toBe("");
  });

  test("keeps the first shape", () => {
    const root = document.createElement("div");

    setTileAspectRatio(root, 1.5);
    setTileAspectRatio(root, 1);
    expect(readAspectRatio(root)).toBe("1.5");
  });
});
