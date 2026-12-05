import { describe, expect, test } from "vitest";
import { ThumbnailRequest } from "@/core/features/thumbnails/thumbnail_request";
import { qualifyThumbnailRequests } from "@/core/features/thumbnails/thumbnail_request_qualifier";

const THUMBNAIL_REQUESTS: Omit<ThumbnailRequest, "quality">[] = ["1", "2"].map(locator => ({
  media: { kind: "image", locator },
  intrinsicSize: { width: 1_000, height: 1_000 },
  tileWidth: 200,
  objectFit: "cover"
}));

describe("qualifyThumbnailRequests", () => {
  test.each<ThumbnailRequest["quality"]>(["medium", "high"])("asks for each request at %s quality", quality => {
    expect(qualifyThumbnailRequests(THUMBNAIL_REQUESTS, quality)).toEqual(THUMBNAIL_REQUESTS.map(thumbnailRequest => ({ ...thumbnailRequest, quality })));
  });

  test("asks for nothing at Low quality", () => {
    expect(qualifyThumbnailRequests(THUMBNAIL_REQUESTS, "low")).toEqual([]);
  });
});
