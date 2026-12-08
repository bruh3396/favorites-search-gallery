import { Media, NO_MEDIA } from "@/core/domain/media/media";
import { describe, expect, test, vi } from "vitest";
import { ObjectFit } from "@/core/utils/geometry/object_fit";
import { Signal } from "@/core/utils/reactive/signal";
import { ThumbnailLoader } from "@/core/features/thumbnails/thumbnail_loader";
import { ThumbnailQuality } from "@/core/features/thumbnails/thumbnail_quality";
import { ThumbnailRequest } from "@/core/features/thumbnails/thumbnail_request";
import { prefetchThumbnails } from "@/core/features/thumbnails/thumbnail_prefetcher";

interface PrefetchOptions {
  mediaByLocator?: ReadonlyMap<string, Media>;
  columnCount?: number;
  thumbnailQuality?: ThumbnailQuality;
}

function createMedia(locator: string): Media {
  return { kind: "image", locator };
}

function prefetch(
  locators: readonly string[],
  { mediaByLocator = new Map(), columnCount = 2, thumbnailQuality = "medium" }: PrefetchOptions = {}
): ThumbnailRequest[] {
  const prefetchMock = vi.fn<ThumbnailLoader["prefetch"]>();

  prefetchThumbnails(locators.map((locator, index) => ({ value: locator, width: 100 + index })), {
    readMedia: locator => mediaByLocator.get(locator) ?? createMedia(locator),
    objectFit: new Signal<ObjectFit>("cover"),
    columnCount: new Signal(columnCount),
    thumbnailQuality: new Signal(thumbnailQuality),
    thumbnailLoader: { prefetch: prefetchMock }
  });
  return [...prefetchMock.mock.lastCall![0]];
}

describe("prefetchThumbnails", () => {
  test("asks for each cell's media at its width, fit and quality, in order", () => {
    expect(prefetch(["a", "b"], { thumbnailQuality: "high" })).toEqual([
      { media: createMedia("a"), tileWidth: 100, objectFit: "cover", quality: "high" },
      { media: createMedia("b"), tileWidth: 101, objectFit: "cover", quality: "high" }
    ]);
  });

  test("skips a cell without media", () => {
    expect(prefetch(["a", "b"], { mediaByLocator: new Map([["a", NO_MEDIA]]) }).map(({ media }) => media)).toEqual([createMedia("b")]);
  });

  test("prefetches up to four columns and drops the waiting prefetches past them", () => {
    expect([prefetch(["a"], { columnCount: 4 }).length, prefetch(["a"], { columnCount: 5 })]).toEqual([1, []]);
  });

  test("drops the waiting prefetches at Low quality", () => {
    expect(prefetch(["a"], { thumbnailQuality: "low" })).toEqual([]);
  });
});
