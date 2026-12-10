import { Media, NO_MEDIA } from "@/core/domain/media/media";
import { Mock, describe, expect, onTestFinished, test, vi } from "vitest";
import { Tile, TileClass, TileProps } from "@/core/ui/post_grid/tile/tile";
import { h, render } from "@/core/ui/h/h";
import { ObjectFit } from "@/core/utils/geometry/object_fit";
import { Signal } from "@/core/utils/reactive/signal";
import { Size } from "@/core/utils/geometry/size";
import { doNothing } from "@/core/utils/function/function_utilities";

type BindThumbnail = TileProps["bindThumbnail"];
type ThumbnailBinding = Parameters<BindThumbnail>[0];

const IMAGE: Media = { kind: "image", locator: "images/123" };
const VIDEO: Media = { kind: "video", locator: "videos/123" };
const PORTRAIT = 0.5;

function setPlaceholderCached(complete: boolean): void {
  vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(complete);
  onTestFinished(() => {
    vi.restoreAllMocks();
  });
}

type DefaultedProp = "onPlainClick" | "resolvePlaceholderUrl" | "observeActive" | "bindThumbnail" | "tileSize" | "objectFit";
type TileOptions = Omit<TileProps, DefaultedProp> & Partial<Pick<TileProps, DefaultedProp>>;

function drawTile(tileOptions: TileOptions): HTMLElement {
  return render(document, () => (
    <Tile
      tileSize={new Signal<Size>({ width: 250, height: 375 })}
      objectFit={new Signal<ObjectFit>("contain")}
      resolvePlaceholderUrl={media => media.locator}
      observeActive={() => doNothing}
      bindThumbnail={() => doNothing}
      onPlainClick={() => true}
      {...tileOptions}
    />
  )).result;
}

function captureBinding(tileOptions: TileOptions): { tile: HTMLElement; bindThumbnail: Mock<BindThumbnail>; thumbnailBinding: ThumbnailBinding } {
  const bindThumbnail = vi.fn<BindThumbnail>(() => doNothing);
  const tile = drawTile({ bindThumbnail, ...tileOptions });
  return { tile, bindThumbnail, thumbnailBinding: bindThumbnail.mock.calls[0][0] };
}

function getLink(tile: HTMLElement): HTMLAnchorElement {
  return tile.querySelector<HTMLAnchorElement>(`.${TileClass.link}`)!;
}

function clickLink(tile: HTMLElement, init: MouseEventInit = {}): MouseEvent {
  const click = new MouseEvent("click", { bubbles: true, cancelable: true, ...init });

  getLink(tile).dispatchEvent(click);
  return click;
}

function getPlaceholder(tile: HTMLElement): HTMLImageElement {
  return tile.querySelector(`.${TileClass.link} > .${TileClass.placeholder}`)!;
}

function readAspectRatio(tile: HTMLElement): string {
  return tile.style.getPropertyValue("--fsg-Tile-aspect-ratio");
}

describe("Tile", () => {
  test("draws the post as a linked placeholder", () => {
    const tile = drawTile({ media: new Signal(IMAGE), aspectRatio: PORTRAIT, actions: [] });

    expect(tile.dataset.mediaKind).toBe("image");
    expect(getPlaceholder(tile)).not.toBeNull();
  });

  test("puts its actions beside the link", () => {
    const action = document.createElement("button");
    const tile = drawTile({ media: new Signal(IMAGE), aspectRatio: PORTRAIT, actions: [action] });

    expect(action.closest(`.${TileClass.link}`)).toBeNull();
    expect(tile.contains(action)).toBe(true);
  });

  test("marks a new post", () => {
    expect(drawTile({ media: new Signal(IMAGE), aspectRatio: PORTRAIT, actions: [], isNew: true }).querySelector("[aria-label='New']")).not.toBeNull();
    expect(drawTile({ media: new Signal(IMAGE), aspectRatio: PORTRAIT, actions: [] }).querySelector("[aria-label='New']")).toBeNull();
  });

  test("follows whether it is dimmed, undimmed when not told", () => {
    const dimmed = new Signal(true);
    const tile = drawTile({ media: new Signal(IMAGE), aspectRatio: PORTRAIT, actions: [], dimmed });
    const dimmedStates = [tile.dataset.dimmed];

    dimmed.value = false;
    dimmedStates.push(tile.dataset.dimmed);
    expect(dimmedStates).toEqual(["true", "false"]);
    expect(drawTile({ media: new Signal(IMAGE), aspectRatio: PORTRAIT, actions: [] }).dataset.dimmed).toBe("false");
  });

  test("keeps its link focusable but without an address while idle", () => {
    const link = getLink(drawTile({ media: new Signal(IMAGE), aspectRatio: PORTRAIT, actions: [], href: "https://posts/123" }));

    expect([link.getAttribute("href"), link.tabIndex, link.target]).toEqual([null, 0, "_blank"]);
  });

  test("addresses its link while pressed, until the pointer leaves", () => {
    const link = getLink(drawTile({ media: new Signal(IMAGE), aspectRatio: PORTRAIT, actions: [], href: "https://posts/123" }));

    link.dispatchEvent(new Event("pointerdown"));
    expect(link.getAttribute("href")).toBe("https://posts/123");
    link.dispatchEvent(new Event("pointerleave"));
    expect(link.getAttribute("href")).toBeNull();
  });

  test("addresses its link while it has keyboard focus", () => {
    const link = getLink(drawTile({ media: new Signal(IMAGE), aspectRatio: PORTRAIT, actions: [], href: "https://posts/123" }));

    document.body.append(link);
    link.focus();
    link.dispatchEvent(new Event("pointerleave"));
    expect(link.getAttribute("href")).toBe("https://posts/123");
    link.blur();
    expect(link.getAttribute("href")).toBeNull();
  });

  test("leaves its link unaddressed on focus that isn't from the keyboard", () => {
    const link = getLink(drawTile({ media: new Signal(IMAGE), aspectRatio: PORTRAIT, actions: [], href: "https://posts/123" }));

    link.dispatchEvent(new FocusEvent("focus"));
    expect(link.getAttribute("href")).toBeNull();
  });

  test("stays out of the tab order without a page to link to", () => {
    expect(getLink(drawTile({ media: new Signal(IMAGE), aspectRatio: PORTRAIT, actions: [] })).hasAttribute("tabindex")).toBe(false);
  });

  test("reports a plain click and keeps the link from following once it is handled", () => {
    const onPlainClick = vi.fn(() => true);
    const tile = drawTile({ media: new Signal(IMAGE), aspectRatio: PORTRAIT, actions: [], onPlainClick });

    expect(clickLink(tile).defaultPrevented).toBe(true);
    expect(onPlainClick).toHaveBeenCalledOnce();
  });

  test("reports a plain mouse press once, keeping the click that follows from the link", () => {
    const onPlainClick = vi.fn(() => true);
    const tile = drawTile({ media: new Signal(IMAGE), aspectRatio: PORTRAIT, actions: [], onPlainClick });
    const press = new PointerEvent("pointerdown", { pointerType: "mouse", button: 0, cancelable: true });

    getLink(tile).dispatchEvent(press);
    expect(onPlainClick).toHaveBeenCalledOnce();
    expect(clickLink(tile).defaultPrevented).toBe(true);
    expect([press.defaultPrevented, onPlainClick.mock.calls.length]).toEqual([true, 1]);
  });

  test("leaves a plain click nobody handles to the link", () => {
    const tile = drawTile({ media: new Signal(IMAGE), aspectRatio: PORTRAIT, actions: [], onPlainClick: () => false });

    expect(clickLink(tile).defaultPrevented).toBe(false);
  });

  test("reports a Ctrl or Meta click instead of following the link", () => {
    const onPlainClick = vi.fn();
    const onCtrlClick = vi.fn();
    const tile = drawTile({ media: new Signal(IMAGE), aspectRatio: PORTRAIT, actions: [], onPlainClick, onCtrlClick });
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
    const tile = drawTile({ media: new Signal(IMAGE), aspectRatio: PORTRAIT, actions: [], onPlainClick, onCtrlClick });

    clickLink(tile, { shiftKey: true });
    clickLink(tile, { altKey: true });
    clickLink(tile, { button: 1 });
    expect(onPlainClick).not.toHaveBeenCalled();
    expect(onCtrlClick).not.toHaveBeenCalled();
  });

  test("leaves a Ctrl click to the browser without a Ctrl click handler", () => {
    const click = new MouseEvent("click", { bubbles: true, cancelable: true, ctrlKey: true });

    getLink(drawTile({ media: new Signal(IMAGE), aspectRatio: PORTRAIT, actions: [] })).dispatchEvent(click);
    expect(click.defaultPrevented).toBe(false);
  });

  test("ignores clicks on an action", () => {
    const onPlainClick = vi.fn();
    const action = document.createElement("button");

    drawTile({ media: new Signal(IMAGE), aspectRatio: PORTRAIT, actions: [action], onPlainClick });
    action.click();
    expect(onPlainClick).not.toHaveBeenCalled();
  });

  test("holds the post's aspect ratio before the placeholder arrives", () => {
    expect(readAspectRatio(drawTile({ media: new Signal(IMAGE), aspectRatio: PORTRAIT, actions: [] }))).toBe("0.5");
  });

  test("leaves the shape to the stylesheet while the aspect ratio is unknown", () => {
    expect(readAspectRatio(drawTile({ media: new Signal(NO_MEDIA), aspectRatio: undefined, actions: [] }))).toBe("");
  });

  test("points its placeholder at the address it resolves for the post", () => {
    const placeholder = getPlaceholder(drawTile({
      media: new Signal(IMAGE), aspectRatio: PORTRAIT, actions: [], resolvePlaceholderUrl: media => `placeholders/${media.locator}`
    }));

    expect(placeholder.getAttribute("src")).toBe("placeholders/images/123");
  });

  test("shows a cached placeholder at once", () => {
    setPlaceholderCached(true);

    expect(getPlaceholder(drawTile({ media: new Signal(IMAGE), aspectRatio: PORTRAIT, actions: [] })).hidden).toBe(false);
  });

  test("hides a placeholder until it loads", () => {
    setPlaceholderCached(false);
    const placeholder = getPlaceholder(drawTile({ media: new Signal(IMAGE), aspectRatio: PORTRAIT, actions: [] }));

    expect(placeholder.hidden).toBe(true);
    placeholder.dispatchEvent(new Event("load"));
    expect(placeholder.hidden).toBe(false);
  });

  test("hides its placeholder while a thumbnail is drawn, and shows it again once the thumbnail clears", () => {
    setPlaceholderCached(true);
    const { tile, thumbnailBinding } = captureBinding({ media: new Signal(IMAGE), aspectRatio: PORTRAIT, actions: [] });
    const placeholderHiddens = [getPlaceholder(tile).hidden];

    thumbnailBinding.onDraw();
    placeholderHiddens.push(getPlaceholder(tile).hidden);
    thumbnailBinding.onClear();
    placeholderHiddens.push(getPlaceholder(tile).hidden);
    expect(placeholderHiddens).toEqual([false, true, false]);
  });

  test("keeps a still loading placeholder hidden when the thumbnail clears", () => {
    setPlaceholderCached(false);
    const { tile, thumbnailBinding } = captureBinding({ media: new Signal(IMAGE), aspectRatio: PORTRAIT, actions: [] });

    thumbnailBinding.onDraw();
    thumbnailBinding.onClear();
    expect(getPlaceholder(tile).hidden).toBe(true);
  });

  test("keeps a placeholder that fails to load hidden", () => {
    setPlaceholderCached(false);
    const placeholder = getPlaceholder(drawTile({ media: new Signal(IMAGE), aspectRatio: PORTRAIT, actions: [] }));

    placeholder.dispatchEvent(new Event("error"));
    expect(placeholder.hidden).toBe(true);
  });

  test("takes its shape from a cached placeholder at once while the aspect ratio is unknown", () => {
    setPlaceholderCached(true);
    vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(300);
    vi.spyOn(HTMLImageElement.prototype, "naturalHeight", "get").mockReturnValue(200);

    expect(readAspectRatio(drawTile({ media: new Signal(IMAGE), aspectRatio: undefined, actions: [] }))).toBe("1.5");
  });

  test("takes its shape from the placeholder while the aspect ratio is unknown", () => {
    setPlaceholderCached(false);
    vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(300);
    vi.spyOn(HTMLImageElement.prototype, "naturalHeight", "get").mockReturnValue(200);
    const tile = drawTile({ media: new Signal(IMAGE), aspectRatio: undefined, actions: [] });

    getPlaceholder(tile).dispatchEvent(new Event("load"));
    expect(readAspectRatio(tile)).toBe("1.5");
  });

  test("binds its own canvas to its thumbnail", () => {
    const { tile, thumbnailBinding } = captureBinding({ media: new Signal(IMAGE), aspectRatio: PORTRAIT, actions: [] });

    expect(tile.contains(thumbnailBinding.canvas)).toBe(true);
  });

  test("asks for its post at the tile's width and fit", () => {
    const media = new Signal(IMAGE);
    const tileSize = new Signal<Size>({ width: 300, height: 450 });
    const objectFit = new Signal<ObjectFit>("cover");
    const { thumbnailBinding } = captureBinding({ media, aspectRatio: PORTRAIT, actions: [], tileSize, objectFit });
    const thumbnailRequests = [thumbnailBinding.request.value];

    tileSize.value = { width: 200, height: 300 };
    objectFit.value = "contain";
    media.value = VIDEO;
    thumbnailRequests.push(thumbnailBinding.request.value);
    expect(thumbnailRequests).toEqual([
      { media: IMAGE, tileWidth: 300, objectFit: "cover" },
      { media: VIDEO, tileWidth: 200, objectFit: "contain" }
    ]);
  });

  test("marks its thumbnail active while its observer reports it active", () => {
    let reportActive: (active: boolean) => void = doNothing;
    const { thumbnailBinding } = captureBinding({
      media: new Signal(IMAGE),
      aspectRatio: PORTRAIT,
      actions: [],
      observeActive: (_element, onActiveChange) => {
        reportActive = onActiveChange;
        return doNothing;
      }
    });
    const actives = [thumbnailBinding.active.value];

    reportActive(true);
    actives.push(thumbnailBinding.active.value);
    reportActive(false);
    actives.push(thumbnailBinding.active.value);
    expect(actives).toEqual([false, true, false]);
  });

  test("observes its own root", () => {
    const observeActive = vi.fn<TileProps["observeActive"]>(() => doNothing);
    const tile = drawTile({ media: new Signal(IMAGE), aspectRatio: PORTRAIT, actions: [], observeActive });

    expect(observeActive).toHaveBeenCalledExactlyOnceWith(tile, expect.any(Function));
  });

  test("stops observing and unbinds its thumbnail once disposed", () => {
    const stopObserving = vi.fn();
    const unbind = vi.fn();
    const { dispose } = render(document, () => (
      <Tile
        media={new Signal(IMAGE)}
        aspectRatio={PORTRAIT}
        tileSize={new Signal<Size>({ width: 250, height: 375 })}
        objectFit={new Signal<ObjectFit>("contain")}
        actions={[]}
        resolvePlaceholderUrl={media => media.locator}
        observeActive={() => stopObserving}
        bindThumbnail={() => unbind}
        onPlainClick={() => true}
      />
    ));

    dispose();
    expect([stopObserving.mock.calls.length, unbind.mock.calls.length]).toEqual([1, 1]);
  });

  test("leaves the placeholder without an address while the post has no media", () => {
    const resolvePlaceholderUrl = vi.fn((media: Media) => media.locator);
    const tile = drawTile({ media: new Signal(NO_MEDIA), aspectRatio: undefined, actions: [], resolvePlaceholderUrl });

    expect(resolvePlaceholderUrl).not.toHaveBeenCalled();
    expect(getPlaceholder(tile).hasAttribute("src")).toBe(false);
  });

  test("follows its media's kind and placeholder address when the media changes", () => {
    const media = new Signal(IMAGE);
    const tile = drawTile({ media, aspectRatio: PORTRAIT, actions: [] });

    media.value = VIDEO;
    expect([tile.dataset.mediaKind, getPlaceholder(tile).getAttribute("src")]).toEqual(["video", "videos/123"]);
  });
});
