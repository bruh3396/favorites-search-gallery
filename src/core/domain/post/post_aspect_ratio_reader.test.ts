import { describe, expect, test } from "vitest";
import { readPostAspectRatio } from "@/core/domain/post/post_aspect_ratio_reader";

describe("readPostAspectRatio", () => {
  test("takes the post's size over its preview's aspect ratio", () => {
    expect(readPostAspectRatio({ width: 300, height: 150, previewAspectRatio: 0.5 })).toBe(2);
  });

  test("falls back to the preview's aspect ratio while the size is unknown", () => {
    expect(readPostAspectRatio({ width: 0, height: 0, previewAspectRatio: 0.5 })).toBe(0.5);
  });

  test("returns no aspect ratio without either", () => {
    expect(readPostAspectRatio({ width: 0, height: 0 })).toBeUndefined();
  });
});
