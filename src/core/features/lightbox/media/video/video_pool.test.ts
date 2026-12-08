import { describe, expect, test, vi } from "vitest";
import { VideoPool } from "@/core/features/lightbox/media/video/video_pool";

function createFakeVideo(): HTMLVideoElement {
  const video = {
    src: "",
    pause: vi.fn(),
    load: vi.fn(),
    removeAttribute: vi.fn((name: string) => {
      if (name === "src") {
        video.src = "";
      }
    })
  };
  return video as unknown as HTMLVideoElement;
}

describe("VideoPool", () => {
  test("creates its videos up front", () => {
    const createVideo = vi.fn(createFakeVideo);

    new VideoPool({ capacity: 2 }, createVideo);
    expect(createVideo).toHaveBeenCalledTimes(2);
  });

  describe("acquire", () => {
    test("hands out a free video pointed at the url", () => {
      const videoPool = new VideoPool({ capacity: 1 }, createFakeVideo);

      expect(videoPool.acquire("a.mp4").src).toBe("a.mp4");
    });

    test("throws once every video is out", () => {
      const videoPool = new VideoPool({ capacity: 1 }, createFakeVideo);

      videoPool.acquire("a.mp4");
      expect(() => videoPool.acquire("b.mp4")).toThrow("No free video element");
    });
  });

  describe("release", () => {
    test("stops the video, drops its source, and makes it free again", () => {
      const videoPool = new VideoPool({ capacity: 1 }, createFakeVideo);
      const video = videoPool.acquire("a.mp4");

      videoPool.release(video);
      expect(video.pause).toHaveBeenCalled();
      expect(video.src).toBe("");
      expect(video.load).toHaveBeenCalled();
      expect(videoPool.acquire("b.mp4")).toBe(video);
    });
  });
});
