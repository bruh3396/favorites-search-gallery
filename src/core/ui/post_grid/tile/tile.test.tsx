import { Tile, TileClass, TileProps } from "@/core/ui/post_grid/tile/tile";
import { describe, expect, onTestFinished, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { GridSizing } from "@/core/ui/post_grid/layout/grid_sizing";
import { ImageLoader } from "@/core/ui/post_grid/tile/image_loading/image_loader";
import { ImageLoaderService } from "@/core/ui/post_grid/tile/image_loading/image_loader_service";
import { MediaItem } from "@/core/domain/media/media_item";
import { NO_MEDIA } from "@/core/domain/media/media";
import { Signal } from "@/core/utils/reactive/signal";
import { TileQuality } from "@/core/ui/post_grid/tile/image_loading/tile_quality";
import { VisibilityObserver } from "@/core/boundary/ports/visibility_observer/visibility_observer";
import { createImageLoaderService } from "@/testing/image_loader_service";
import { doNothing } from "@/core/utils/function/function_utilities";
import { pickDecodeWidth } from "@/core/ui/post_grid/tile/image_loading/decode_width_picker";

const IMAGE: MediaItem = { id: "123", media: { kind: "image", locator: "images/123" } };
const PLACEHOLDER: MediaItem = { id: "456", media: NO_MEDIA };
const PORTRAIT = { width: 1_200, height: 1_800 };
const UNKNOWN = { width: 0, height: 0 };

function setPreviewCached(complete: boolean): void {
  vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(complete);
  onTestFinished(() => {
    vi.restoreAllMocks();
  });
}

type TileOptions = Omit<TileProps, "onPlainClick" | "visibilityObserver" | "scrollContainer" | "imageLoaderService" | "sizing"> &
  Partial<Pick<TileProps, "onPlainClick" | "visibilityObserver" | "scrollContainer" | "imageLoaderService" | "sizing">>;

function drawTile(tileOptions: TileOptions): HTMLElement {
  return render(document, () => (
    <Tile
      sizing={new Signal<GridSizing>({ layout: "column", columnCount: 4, gridWidth: 1_000 })}
      visibilityObserver={{ observe: () => () => { } }}
      scrollContainer={null}
      imageLoaderService={createImageLoaderService()}
      onPlainClick={() => true}
      {...tileOptions}
    />
  )).result;
}

function getLink(tile: HTMLElement): HTMLAnchorElement {
  return tile.querySelector<HTMLAnchorElement>(`.${TileClass.link}`)!;
}

function clickLink(tile: HTMLElement, init: MouseEventInit = {}): MouseEvent {
  const click = new MouseEvent("click", { bubbles: true, cancelable: true, ...init });

  getLink(tile).dispatchEvent(click);
  return click;
}

function getPreview(tile: HTMLElement): HTMLImageElement {
  return tile.querySelector(`.${TileClass.link} > .${TileClass.preview}`)!;
}

function readAspectRatio(tile: HTMLElement): string {
  return tile.style.getPropertyValue("--fsg-Tile-aspect-ratio");
}

describe("Tile", () => {
  test("draws the post as a linked preview", () => {
    const tile = drawTile({ mediaItem: IMAGE, size: PORTRAIT, actions: [] });

    expect(tile.dataset.mediaKind).toBe("image");
    expect(getPreview(tile)).not.toBeNull();
  });

  test("puts its actions beside the link", () => {
    const action = document.createElement("button");
    const tile = drawTile({ mediaItem: IMAGE, size: PORTRAIT, actions: [action] });

    expect(action.closest(`.${TileClass.link}`)).toBeNull();
    expect(tile.contains(action)).toBe(true);
  });

  test("marks a new post", () => {
    expect(drawTile({ mediaItem: IMAGE, size: PORTRAIT, actions: [], isNew: true }).querySelector("[aria-label='New']")).not.toBeNull();
    expect(drawTile({ mediaItem: IMAGE, size: PORTRAIT, actions: [] }).querySelector("[aria-label='New']")).toBeNull();
  });

  test("keeps its link focusable but without an address while idle", () => {
    const link = getLink(drawTile({ mediaItem: IMAGE, size: PORTRAIT, actions: [], href: "https://posts/123" }));

    expect([link.getAttribute("href"), link.tabIndex, link.target]).toEqual([null, 0, "_blank"]);
  });

  test("addresses its link while pressed, until the pointer leaves", () => {
    const link = getLink(drawTile({ mediaItem: IMAGE, size: PORTRAIT, actions: [], href: "https://posts/123" }));

    link.dispatchEvent(new Event("pointerdown"));
    expect(link.getAttribute("href")).toBe("https://posts/123");
    link.dispatchEvent(new Event("pointerleave"));
    expect(link.getAttribute("href")).toBeNull();
  });

  test("addresses its link while it has keyboard focus", () => {
    const link = getLink(drawTile({ mediaItem: IMAGE, size: PORTRAIT, actions: [], href: "https://posts/123" }));

    document.body.append(link);
    link.focus();
    link.dispatchEvent(new Event("pointerleave"));
    expect(link.getAttribute("href")).toBe("https://posts/123");
    link.blur();
    expect(link.getAttribute("href")).toBeNull();
  });

  test("leaves its link unaddressed on focus that isn't from the keyboard", () => {
    const link = getLink(drawTile({ mediaItem: IMAGE, size: PORTRAIT, actions: [], href: "https://posts/123" }));

    link.dispatchEvent(new FocusEvent("focus"));
    expect(link.getAttribute("href")).toBeNull();
  });

  test("stays out of the tab order without a page to link to", () => {
    expect(getLink(drawTile({ mediaItem: IMAGE, size: PORTRAIT, actions: [] })).hasAttribute("tabindex")).toBe(false);
  });

  test("reports a plain click and keeps the link from following once it is handled", () => {
    const onPlainClick = vi.fn(() => true);
    const tile = drawTile({ mediaItem: IMAGE, size: PORTRAIT, actions: [], onPlainClick });

    expect(clickLink(tile).defaultPrevented).toBe(true);
    expect(onPlainClick).toHaveBeenCalledOnce();
  });

  test("reports a plain mouse press once, keeping the click that follows from the link", () => {
    const onPlainClick = vi.fn(() => true);
    const tile = drawTile({ mediaItem: IMAGE, size: PORTRAIT, actions: [], onPlainClick });
    const press = new PointerEvent("pointerdown", { pointerType: "mouse", button: 0, cancelable: true });

    getLink(tile).dispatchEvent(press);
    expect(onPlainClick).toHaveBeenCalledOnce();
    expect(clickLink(tile).defaultPrevented).toBe(true);
    expect([press.defaultPrevented, onPlainClick.mock.calls.length]).toEqual([true, 1]);
  });

  test("leaves a plain click nobody handles to the link", () => {
    const tile = drawTile({ mediaItem: IMAGE, size: PORTRAIT, actions: [], onPlainClick: () => false });

    expect(clickLink(tile).defaultPrevented).toBe(false);
  });

  test("reports a Ctrl or Meta click instead of following the link", () => {
    const onPlainClick = vi.fn();
    const onCtrlClick = vi.fn();
    const tile = drawTile({ mediaItem: IMAGE, size: PORTRAIT, actions: [], onPlainClick, onCtrlClick });
    const click = new MouseEvent("click", { bubbles: true, cancelable: true, ctrlKey: true });

    getLink(tile).dispatchEvent(click);
    clickLink(tile, { metaKey: true });
    expect(click.defaultPrevented).toBe(true);
    expect(onCtrlClick).toHaveBeenCalledTimes(2);
    expect(onPlainClick).not.toHaveBeenCalled();
  });

  test("leaves other modified and non-primary clicks to the browser", () => {
    const onPlainClick = vi.fn();
    const onCtrlClick = vi.fn();
    const tile = drawTile({ mediaItem: IMAGE, size: PORTRAIT, actions: [], onPlainClick, onCtrlClick });

    clickLink(tile, { shiftKey: true });
    clickLink(tile, { altKey: true });
    clickLink(tile, { button: 1 });
    expect(onPlainClick).not.toHaveBeenCalled();
    expect(onCtrlClick).not.toHaveBeenCalled();
  });

  test("leaves a Ctrl click to the browser without a Ctrl click handler", () => {
    const click = new MouseEvent("click", { bubbles: true, cancelable: true, ctrlKey: true });

    getLink(drawTile({ mediaItem: IMAGE, size: PORTRAIT, actions: [] })).dispatchEvent(click);
    expect(click.defaultPrevented).toBe(false);
  });

  test("ignores clicks on an action", () => {
    const onPlainClick = vi.fn();
    const action = document.createElement("button");

    drawTile({ mediaItem: IMAGE, size: PORTRAIT, actions: [action], onPlainClick });
    action.click();
    expect(onPlainClick).not.toHaveBeenCalled();
  });

  test("holds the post's shape before the preview arrives", () => {
    expect(readAspectRatio(drawTile({ mediaItem: IMAGE, size: PORTRAIT, actions: [] }))).toBe("1200 / 1800");
  });

  test("leaves the shape to the stylesheet while the size is unknown", () => {
    expect(readAspectRatio(drawTile({ mediaItem: PLACEHOLDER, size: UNKNOWN, actions: [] }))).toBe("");
  });

  test("points its preview at the post's preview address", () => {
    expect(getPreview(drawTile({ mediaItem: IMAGE, size: PORTRAIT, actions: [] })).getAttribute("src")).toBe("images/123");
  });

  test("shows a cached preview at once", () => {
    setPreviewCached(true);

    expect(getPreview(drawTile({ mediaItem: IMAGE, size: PORTRAIT, actions: [] })).hidden).toBe(false);
  });

  test("hides a preview until it loads", () => {
    setPreviewCached(false);
    const preview = getPreview(drawTile({ mediaItem: IMAGE, size: PORTRAIT, actions: [] }));

    expect(preview.hidden).toBe(true);
    preview.dispatchEvent(new Event("load"));
    expect(preview.hidden).toBe(false);
  });

  test("keeps a preview that fails to load hidden", () => {
    setPreviewCached(false);
    const preview = getPreview(drawTile({ mediaItem: IMAGE, size: PORTRAIT, actions: [] }));

    preview.dispatchEvent(new Event("error"));
    expect(preview.hidden).toBe(true);
  });

  test("marks its preview entered once the fade ends, so moving the tile doesn't fade it again", () => {
    const preview = getPreview(drawTile({ mediaItem: IMAGE, size: PORTRAIT, actions: [] }));

    expect(preview.dataset.entered).toBeUndefined();
    preview.dispatchEvent(new Event("animationend"));
    expect(preview.dataset.entered).toBe("");
  });

  test("takes its shape from a cached preview at once while the size is unknown", () => {
    setPreviewCached(true);
    vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(300);
    vi.spyOn(HTMLImageElement.prototype, "naturalHeight", "get").mockReturnValue(200);

    expect(readAspectRatio(drawTile({ mediaItem: IMAGE, size: UNKNOWN, actions: [] }))).toBe("300 / 200");
  });

  test("takes its shape from the preview while the size is unknown", () => {
    setPreviewCached(false);
    vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(300);
    vi.spyOn(HTMLImageElement.prototype, "naturalHeight", "get").mockReturnValue(200);
    const tile = drawTile({ mediaItem: IMAGE, size: UNKNOWN, actions: [] });

    getPreview(tile).dispatchEvent(new Event("load"));
    expect(readAspectRatio(tile)).toBe("300 / 200");
  });

  test("shows the HD image once the tile is visible", () => {
    const show = vi.spyOn(ImageLoader.prototype, "show").mockImplementation(doNothing);
    let reportVisibility: (visible: boolean) => void = doNothing;
    const visibilityObserver = {
      observe: (_element: Element, _scrollContainer: Element | null, onVisibility: (visible: boolean) => void): (() => void) => {
        reportVisibility = onVisibility;
        return doNothing;
      }
    };

    onTestFinished(() => {
      vi.restoreAllMocks();
    });
    drawTile({
      mediaItem: IMAGE,
      size: PORTRAIT,
      actions: [],
      imageLoaderService: createImageLoaderService({ tileQuality: new Signal<TileQuality>("medium") }),
      visibilityObserver
    });
    expect(show).not.toHaveBeenCalled();
    reportVisibility(true);
    expect(show).toHaveBeenCalledOnce();
  });

  test("watches its visibility within the scroll container it is given", () => {
    const scrollContainer = document.createElement("div");
    const observe = vi.fn<VisibilityObserver["observe"]>(() => doNothing);
    const tile = drawTile({ mediaItem: IMAGE, size: PORTRAIT, actions: [], visibilityObserver: { observe }, scrollContainer });

    expect(observe).toHaveBeenCalledExactlyOnceWith(tile, scrollContainer, expect.any(Function));
  });

  test("sizes the HD image from the grid's sizing and the post's size", () => {
    const createLoader = vi.spyOn(ImageLoaderService.prototype, "createLoader");
    const sizing = new Signal<GridSizing>({ layout: "row", columnCount: 4, gridWidth: 1_000 });

    onTestFinished(() => {
      vi.restoreAllMocks();
    });
    drawTile({ mediaItem: IMAGE, size: PORTRAIT, actions: [], sizing });
    const { targetWidth } = createLoader.mock.calls[0][2];

    expect(targetWidth.value).toBe(pickDecodeWidth(sizing.value, PORTRAIT, 1));
    sizing.value = { layout: "row", columnCount: 1, gridWidth: 1_000 };
    expect(targetWidth.value).toBe(pickDecodeWidth(sizing.value, PORTRAIT, 1));
  });

  test("sizes the HD image at the oversample its tile quality asks for", () => {
    const createLoader = vi.spyOn(ImageLoaderService.prototype, "createLoader");
    const sizing = new Signal<GridSizing>({ layout: "row", columnCount: 4, gridWidth: 1_000 });
    const tileQuality = new Signal<TileQuality>("medium");

    onTestFinished(() => {
      vi.restoreAllMocks();
    });
    drawTile({ mediaItem: IMAGE, size: PORTRAIT, actions: [], sizing, imageLoaderService: createImageLoaderService({ tileQuality }, { highOversample: 3 }) });
    const { targetWidth } = createLoader.mock.calls[0][2];

    tileQuality.value = "high";
    expect(targetWidth.value).toBe(pickDecodeWidth(sizing.value, PORTRAIT, 3));
  });

  test("covers a square tile with a crop, and fits every other layout", () => {
    const createLoader = vi.spyOn(ImageLoaderService.prototype, "createLoader");
    const sizing = new Signal<GridSizing>({ layout: "square", columnCount: 4, gridWidth: 1_000 });

    onTestFinished(() => {
      vi.restoreAllMocks();
    });
    drawTile({ mediaItem: IMAGE, size: PORTRAIT, actions: [], sizing });
    const { objectFit } = createLoader.mock.calls[0][2];

    expect(objectFit.value).toBe("cover");
    sizing.value = { layout: "grid", columnCount: 4, gridWidth: 1_000 };
    expect(objectFit.value).toBe("contain");
  });

  test("leaves a placeholder's preview without an address", () => {
    const getPreviewUrl = vi.spyOn(ImageLoaderService.prototype, "resolvePreviewUrl");

    onTestFinished(() => {
      vi.restoreAllMocks();
    });
    const tile = drawTile({ mediaItem: PLACEHOLDER, size: UNKNOWN, actions: [] });

    expect(getPreviewUrl).not.toHaveBeenCalled();
    expect(getPreview(tile).hasAttribute("src")).toBe(false);
  });
});
