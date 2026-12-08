import { Mock, describe, expect, test, vi } from "vitest";
import { TileThumbnailBinding, TileThumbnailBindingDependencies, createTileThumbnailBinding } from "@/core/features/thumbnails/tile_thumbnail_binding";
import { MemoryRemoteMedia } from "@/adapters/memory/ports/remote_media/memory_remote_media";
import { Signal } from "@/core/utils/reactive/signal";
import { ThumbnailQuality } from "@/core/features/thumbnails/thumbnail_quality";

type ThumbnailLoad = TileThumbnailBindingDependencies["thumbnailLoader"]["load"];
type Observe = TileThumbnailBindingDependencies["visibilityObserver"]["observe"];

const MEDIA = { kind: "image", locator: "a" } as const;

interface Setup {
  tileThumbnailBinding: TileThumbnailBinding;
  scrollContainer: Element;
  observe: Mock<Observe>;
  load: Mock<ThumbnailLoad>;
}

function setup({ paused = false } = {}): Setup {
  const scrollContainer = {} as Element;
  const observe = vi.fn<Observe>(() => (): void => undefined);
  const load = vi.fn<ThumbnailLoad>(() => new Promise<undefined>(() => undefined));
  const tileThumbnailBinding = createTileThumbnailBinding({
    visibilityObserver: { observe },
    scrollContainer,
    remoteMedia: new MemoryRemoteMedia(),
    thumbnailLoader: { load },
    thumbnailQuality: new Signal<ThumbnailQuality>("high"),
    paused: new Signal(paused)
  });
  return { tileThumbnailBinding, scrollContainer, observe, load };
}

function bindActiveTile({ bindThumbnail }: TileThumbnailBinding): void {
  bindThumbnail({
    canvas: { hidden: true } as HTMLCanvasElement,
    request: new Signal({ media: MEDIA, tileWidth: 100, objectFit: "cover" as const }),
    active: new Signal(true),
    onDraw: () => undefined,
    onClear: () => undefined
  });
}

describe("createTileThumbnailBinding", () => {
  test("watches a tile within its scroll container", () => {
    const { tileThumbnailBinding, scrollContainer, observe } = setup();
    const element = {} as Element;

    tileThumbnailBinding.observeActive(element, () => undefined);
    expect(observe.mock.calls[0].slice(0, 2)).toEqual([element, scrollContainer]);
  });

  test("loads an active tile's thumbnail at the chosen quality", () => {
    const { tileThumbnailBinding, load } = setup();

    bindActiveTile(tileThumbnailBinding);
    expect(load.mock.calls.map(([thumbnailRequest]) => thumbnailRequest)).toEqual([{ media: MEDIA, tileWidth: 100, objectFit: "cover", quality: "high" }]);
  });

  test("loads nothing while paused", () => {
    const { tileThumbnailBinding, load } = setup({ paused: true });

    bindActiveTile(tileThumbnailBinding);
    expect(load).not.toHaveBeenCalled();
  });
});
