import { TileHeart, TileHeartClass, TileHeartProps } from "@/core/ui/post_grid/tile/tile_heart";
import { describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { Signal } from "@/core/utils/reactive/signal";
import { TileHeartVisibility } from "@/core/ui/post_grid/tile/tile_heart_visibility";

function drawTileHeart(partialTileHeartProps: Partial<TileHeartProps> = {}): HTMLElement {
  return render(document, () => (
    <TileHeart
      favorited={new Signal(false)}
      tileHeartVisibility={new Signal<TileHeartVisibility>("always")}
      marksFavorited={new Signal(false)}
      onFavoritedChange={() => { }}
      {...partialTileHeartProps}
    />
  )).result;
}

function getButton(tileHeart: HTMLElement): HTMLButtonElement {
  return tileHeart.querySelector("button")!;
}

describe("TileHeart", () => {
  test("flips at once on each click, whatever the source says, and reports each flip", () => {
    const onFavoritedChange = vi.fn();
    const button = getButton(drawTileHeart({ favorited: new Signal(true), onFavoritedChange }));

    button.click();
    const firstPressed = button.getAttribute("aria-pressed");

    button.click();
    expect([firstPressed, button.getAttribute("aria-pressed"), onFavoritedChange.mock.calls]).toEqual(["false", "true", [[false], [true]]]);
  });

  test("follows the source when it changes", () => {
    const favorited = new Signal(true);
    const button = getButton(drawTileHeart({ favorited }));

    button.click();
    favorited.value = false;
    favorited.value = true;
    expect(button.getAttribute("aria-pressed")).toBe("true");
  });

  test("keeps its Favorite label and shows the favorite as pressed", () => {
    const favorited = new Signal(false);
    const button = getButton(drawTileHeart({ favorited }));

    expect([button.getAttribute("aria-label"), button.getAttribute("aria-pressed")]).toEqual(["Favorite", "false"]);
    favorited.value = true;
    expect([button.getAttribute("aria-label"), button.getAttribute("aria-pressed")]).toEqual(["Favorite", "true"]);
  });

  test("follows the visibility setting", () => {
    const tileHeartVisibility = new Signal<TileHeartVisibility>("off");
    const tileHeart = drawTileHeart({ tileHeartVisibility });

    expect(tileHeart.dataset.visibility).toBe("off");
    tileHeartVisibility.value = "hover";
    expect(tileHeart.dataset.visibility).toBe("hover");
  });

  test("pops only when a click adds, until the pop ends", () => {
    const favorited = new Signal(false);
    const tileHeart = drawTileHeart({ favorited });
    const button = getButton(tileHeart);
    const popped: (string | undefined)[] = [];

    favorited.value = true;
    popped.push(tileHeart.dataset.popping);
    button.click();
    popped.push(tileHeart.dataset.popping);
    button.click();
    popped.push(tileHeart.dataset.popping);
    tileHeart.querySelector(`.${TileHeartClass.disc}`)!.dispatchEvent(new Event("animationend", { bubbles: true }));
    popped.push(tileHeart.dataset.popping);
    expect(popped).toEqual(["false", "false", "true", "false"]);
  });

  test("stops previewing the fill after a click until the pointer leaves", () => {
    const tileHeart = drawTileHeart({ favorited: new Signal(true) });
    const button = getButton(tileHeart);
    const previewed = [tileHeart.dataset.previewing];

    button.click();
    previewed.push(tileHeart.dataset.previewing);
    button.dispatchEvent(new Event("pointerleave"));
    previewed.push(tileHeart.dataset.previewing);
    expect(previewed).toEqual(["true", "false", "true"]);
  });

  test("follows whether it marks favorites", () => {
    const marksFavorited = new Signal(false);
    const tileHeart = drawTileHeart({ marksFavorited });

    expect(tileHeart.dataset.marksFavorited).toBe("false");
    marksFavorited.value = true;
    expect(tileHeart.dataset.marksFavorited).toBe("true");
  });
});
