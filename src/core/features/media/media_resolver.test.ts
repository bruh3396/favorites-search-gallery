import { describe, expect, test, vi } from "vitest";
import { Media } from "@/core/domain/media/media";
import { MediaResolver } from "@/core/features/media/media_resolver";
import { flushMicrotasks } from "@/testing/microtask_utilities";

const UNTAGGED = { id: "1", media: { kind: "image", locator: "animation" } } as const;
const GIF: Media = { kind: "gif", locator: "animation.gif" };
const VIDEO = { id: "2", media: { kind: "video", locator: "clip.mp4" } } as const;

function resolveAsGiven(media: Media): Promise<Media> {
  return Promise.resolve(media);
}

describe("MediaResolver", () => {
  describe("readResolved", () => {
    test("returns items with the media they resolved to", async() => {
      const mediaResolver = new MediaResolver(() => Promise.resolve(GIF));

      mediaResolver.resolve([UNTAGGED]);
      await flushMicrotasks();
      expect(mediaResolver.readResolved([UNTAGGED])).toEqual([{ id: "1", media: GIF }]);
    });

    test("leaves out items still resolving", () => {
      const mediaResolver = new MediaResolver(() => new Promise(() => undefined));

      mediaResolver.resolve([UNTAGGED]);
      expect(mediaResolver.readResolved([UNTAGGED])).toEqual([]);
    });

    test("returns only the items asked for", async() => {
      const mediaResolver = new MediaResolver(resolveAsGiven);

      mediaResolver.resolve([UNTAGGED, VIDEO]);
      await flushMicrotasks();
      expect(mediaResolver.readResolved([VIDEO])).toEqual([VIDEO]);
    });
  });

  describe("resolve", () => {
    test("resolves each item once", async() => {
      const resolveMedia = vi.fn(resolveAsGiven);
      const mediaResolver = new MediaResolver(resolveMedia);

      mediaResolver.resolve([UNTAGGED]);
      mediaResolver.resolve([UNTAGGED, VIDEO]);
      await flushMicrotasks();
      mediaResolver.resolve([UNTAGGED, VIDEO]);
      expect(resolveMedia.mock.calls.map(([media]) => media)).toEqual([UNTAGGED.media, VIDEO.media]);
    });

    test("keeps the media it was given when resolving fails", async() => {
      const mediaResolver = new MediaResolver(() => Promise.reject(new Error("offline")));

      mediaResolver.resolve([UNTAGGED]);
      await flushMicrotasks();
      expect(mediaResolver.readMedia("1")).toEqual(UNTAGGED.media);
    });
  });

  describe("corrected", () => {
    test("reports an item whose media resolves to another kind", async() => {
      const mediaResolver = new MediaResolver(() => Promise.resolve(GIF));
      const corrected = vi.fn();

      mediaResolver.corrected.on(corrected);
      mediaResolver.resolve([UNTAGGED]);
      await flushMicrotasks();
      expect(corrected).toHaveBeenCalledExactlyOnceWith({ id: "1", media: GIF });
    });

    test("stays quiet when the kind holds", async() => {
      const mediaResolver = new MediaResolver(() => Promise.resolve({ kind: "image", locator: "animation.png" }));
      const corrected = vi.fn();

      mediaResolver.corrected.on(corrected);
      mediaResolver.resolve([UNTAGGED]);
      await flushMicrotasks();
      expect(corrected).not.toHaveBeenCalled();
    });
  });

  describe("readMedia", () => {
    test("returns undefined for an item not yet resolved", () => {
      expect(new MediaResolver(resolveAsGiven).readMedia("1")).toBeUndefined();
    });
  });
});
