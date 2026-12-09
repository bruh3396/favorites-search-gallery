import { describe, expect, test, vi } from "vitest";
import { RemoteMedia } from "@/core/boundary/ports/remote_media/remote_media";
import { createPost } from "@/testing/post";
import { fillPreviewAspectRatio } from "@/core/boundary/ports/remote_media/preview_aspect_ratio_filler";

describe("fillPreviewAspectRatio", () => {
  test("keeps a post that already has a size without probing", async() => {
    const post = createPost({ width: 200, height: 100 });
    const probePreviewAspectRatio = vi.fn<RemoteMedia["probePreviewAspectRatio"]>(() => Promise.resolve(0.5));

    expect(await fillPreviewAspectRatio(post, { probePreviewAspectRatio })).toBe(post);
    expect(probePreviewAspectRatio).not.toHaveBeenCalled();
  });

  test("keeps a post that already has a measured preview without probing", async() => {
    const post = createPost({ width: 0, height: 0, previewAspectRatio: 1.5 });
    const probePreviewAspectRatio = vi.fn<RemoteMedia["probePreviewAspectRatio"]>(() => Promise.resolve(0.5));

    expect(await fillPreviewAspectRatio(post, { probePreviewAspectRatio })).toBe(post);
    expect(probePreviewAspectRatio).not.toHaveBeenCalled();
  });

  test("measures the preview of an unsized post", async() => {
    const post = createPost({ width: 0, height: 0 });
    const probePreviewAspectRatio = vi.fn<RemoteMedia["probePreviewAspectRatio"]>(() => Promise.resolve(0.75));

    expect(await fillPreviewAspectRatio(post, { probePreviewAspectRatio })).toEqual({ ...post, previewAspectRatio: 0.75 });
    expect(probePreviewAspectRatio).toHaveBeenCalledWith(post.media);
  });

  test("leaves an unsized post as it is when the preview can't be measured", async() => {
    const post = createPost({ width: 0, height: 0 });
    const probePreviewAspectRatio = (): Promise<number> => Promise.reject(new Error("Unmeasured"));

    expect(await fillPreviewAspectRatio(post, { probePreviewAspectRatio })).toBe(post);
  });
});
