import { describe, expect, test, vi } from "vitest";
import { DecodeTarget } from "@/core/boundary/ports/remote_media/decode_target";
import { Media } from "@/core/domain/media/media";
import { RemoteMedia } from "@/core/boundary/ports/remote_media/remote_media";
import { Rule34CdnRemoteMedia } from "@/adapters/rule34_cdn/ports/remote_media/rule34_cdn_remote_media";
import { createDecodedImage } from "@/testing/decoded_image";

const VIDEO: Media = { kind: "video", locator: "1234/a1b2c3" };
const RESOLVED: Media = { kind: "video", locator: "1234/a1b2c3.mp4" };
const ORIGINAL = "https://original/1234/a1b2c3.mp4";
const DECODED_IMAGE = createDecodedImage();
const TARGET_SIZE = { width: 500, height: 400 };
const CONTAIN_DECODE_TARGET: DecodeTarget = { size: TARGET_SIZE, objectFit: "contain", resizeQuality: "high" };
const IMAGE = document.createElement("img");
const FILE = new File(["video"], "a1b2c3.mp4", { type: "video/mp4" });

interface FakeRule34CdnClient {
  resolveMedia: ReturnType<typeof vi.fn<(media: Media) => Promise<Media>>>;
  previewUrl: ReturnType<typeof vi.fn<(media: Media) => string>>;
  displayUrl: ReturnType<typeof vi.fn<(media: Media) => Promise<string>>>;
  decodeImage: ReturnType<typeof vi.fn<RemoteMedia["decodeImage"]>>;
  loadOriginal: ReturnType<typeof vi.fn<(media: Media, signal?: AbortSignal) => Promise<HTMLImageElement>>>;
  fetchOriginal: ReturnType<typeof vi.fn<(media: Media, signal?: AbortSignal) => Promise<File>>>;
  probeDurationSeconds: ReturnType<typeof vi.fn<(media: Media) => Promise<number>>>;
  probePreviewAspectRatio: ReturnType<typeof vi.fn<(media: Media) => Promise<number>>>;
}

function setup(): { remoteMedia: Rule34CdnRemoteMedia; rule34CdnClient: FakeRule34CdnClient } {
  const rule34CdnClient: FakeRule34CdnClient = {
    resolveMedia: vi.fn(() => Promise.resolve(RESOLVED)),
    previewUrl: vi.fn((media: Media) => `https://preview/${media.locator}`),
    displayUrl: vi.fn(() => Promise.resolve(ORIGINAL)),
    decodeImage: vi.fn(() => Promise.resolve(DECODED_IMAGE)),
    loadOriginal: vi.fn(() => Promise.resolve(IMAGE)),
    fetchOriginal: vi.fn(() => Promise.resolve(FILE)),
    probeDurationSeconds: vi.fn(() => Promise.resolve(12)),
    probePreviewAspectRatio: vi.fn(() => Promise.resolve(0.75))
  };
  return { remoteMedia: new Rule34CdnRemoteMedia(rule34CdnClient), rule34CdnClient };
}

describe("Rule34CdnRemoteMedia", () => {
  test("resolves media", async() => {
    const { remoteMedia, rule34CdnClient } = setup();

    expect(await remoteMedia.resolveMedia(VIDEO)).toBe(RESOLVED);
    expect(rule34CdnClient.resolveMedia).toHaveBeenCalledWith(VIDEO);
  });

  test("gives a preview's URL", () => {
    expect(setup().remoteMedia.resolvePreviewUrl(VIDEO)).toBe("https://preview/1234/a1b2c3");
  });

  test("gives the URL an original is shown from", async() => {
    const { remoteMedia, rule34CdnClient } = setup();

    expect(await remoteMedia.resolveOriginalUrl(VIDEO)).toBe(ORIGINAL);
    expect(rule34CdnClient.displayUrl).toHaveBeenCalledWith(VIDEO);
  });

  test("decodes the image", async() => {
    const { remoteMedia, rule34CdnClient } = setup();
    const signal = new AbortController().signal;

    expect(await remoteMedia.decodeImage(VIDEO, signal, CONTAIN_DECODE_TARGET)).toBe(DECODED_IMAGE);
    expect(rule34CdnClient.decodeImage).toHaveBeenCalledWith(VIDEO, signal, CONTAIN_DECODE_TARGET);
  });

  test("loads the original", async() => {
    const { remoteMedia, rule34CdnClient } = setup();
    const signal = new AbortController().signal;

    expect(await remoteMedia.loadOriginal(VIDEO, signal)).toBe(IMAGE);
    expect(rule34CdnClient.loadOriginal).toHaveBeenCalledWith(VIDEO, signal);
  });

  test("fetches the original's file", async() => {
    const { remoteMedia, rule34CdnClient } = setup();

    const signal = new AbortController().signal;

    expect(await remoteMedia.fetchOriginal(VIDEO, signal)).toBe(FILE);
    expect(rule34CdnClient.fetchOriginal).toHaveBeenCalledWith(VIDEO, signal);
  });

  test("probes the original's duration", async() => {
    const { remoteMedia, rule34CdnClient } = setup();

    expect(await remoteMedia.probeDurationSeconds(VIDEO)).toBe(12);
    expect(rule34CdnClient.probeDurationSeconds).toHaveBeenCalledWith(VIDEO);
  });

  test("probes the preview's aspect ratio", async() => {
    const { remoteMedia, rule34CdnClient } = setup();

    expect(await remoteMedia.probePreviewAspectRatio(VIDEO)).toBe(0.75);
    expect(rule34CdnClient.probePreviewAspectRatio).toHaveBeenCalledWith(VIDEO);
  });
});
