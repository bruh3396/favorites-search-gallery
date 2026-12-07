import { Rule34CdnClient, Rule34CdnClientDependencies } from "@/adapters/rule34_cdn/client/rule34_cdn_client";
import { describe, expect, test, vi } from "vitest";
import { DEFAULT_RULE34_CDN_IMAGE_DECODER_CONFIGURATION } from "@/adapters/rule34_cdn/client/rule34_cdn_image_decoder";
import { DEFAULT_RULE34_CDN_PREVIEW_ASPECT_RATIO_PROBER_CONFIGURATION } from "@/adapters/rule34_cdn/client/rule34_cdn_preview_aspect_ratio_prober";
import { DecodeTarget } from "@/core/boundary/ports/remote_media/decode_target";
import { Media } from "@/core/domain/media/media";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { Rule34CdnFetch } from "@/adapters/rule34_cdn/client/rule34_cdn_fetch";
import { Rule34CdnVideoDurationProber } from "@/adapters/rule34_cdn/client/rule34_cdn_video_duration_prober";
import { advanceAndSettle } from "@/testing/microtask_utilities";
import { createDecodedImage } from "@/testing/decoded_image";

type Fetch = Rule34CdnFetch;
type FetchMock = ReturnType<typeof vi.fn<Fetch>>;
type DecodeBitmap = Rule34CdnClientDependencies["decodeBitmap"];
type LoadImageElement = (url: string, signal?: AbortSignal) => Promise<HTMLImageElement>;
type DecodeInWorker = Rule34CdnClientDependencies["decodeInWorker"];

const DECODED_IMAGE = createDecodedImage();
const TARGET_SIZE = { width: 500, height: 400 };
const CONTAIN_DECODE_TARGET: DecodeTarget = { size: TARGET_SIZE, objectFit: "contain", resizeQuality: "high" };
const COVER_DECODE_TARGET: DecodeTarget = { size: TARGET_SIZE, objectFit: "cover", resizeQuality: "high" };
const GIF_ORIGINAL = "https://rule34.xxx/images/1234/a1b2c3.gif?fsg";
const GIF_ON_WIMG = "https://wimg.rule34.xxx/images/1234/a1b2c3.gif?fsg";

function respondWithBytes(): Promise<Response> {
  return Promise.resolve(new Response("bytes"));
}

function rejectEveryImage(): Promise<HTMLImageElement> {
  return Promise.reject(new Error("Could not load image"));
}

interface Setup {
  rule34CdnClient: Rule34CdnClient;
  fetch: FetchMock;
  fetchVideo: FetchMock;
  scheduler: MemoryScheduler;
  decodeBitmap: ReturnType<typeof vi.fn<DecodeBitmap>>;
  loadImageElement: ReturnType<typeof vi.fn<LoadImageElement>>;
  decodeInWorker: ReturnType<typeof vi.fn<DecodeInWorker>>;
}

function setup(respond: Fetch = respondWithBytes, load: LoadImageElement = rejectEveryImage): Setup {
  const fetch = vi.fn<Fetch>(respond);
  const fetchVideo = vi.fn<Fetch>(respond);
  const scheduler = new MemoryScheduler();
  const decodeBitmap = vi.fn<DecodeBitmap>(() => Promise.resolve(DECODED_IMAGE));
  const loadImageElement = vi.fn<LoadImageElement>(load);
  const decodeInWorker = vi.fn<DecodeInWorker>(() => Promise.resolve(undefined));
  const rule34CdnClient = new Rule34CdnClient({
    rule34CdnImageDecoderConfiguration: DEFAULT_RULE34_CDN_IMAGE_DECODER_CONFIGURATION,
    rule34CdnPreviewAspectRatioProberConfiguration: DEFAULT_RULE34_CDN_PREVIEW_ASPECT_RATIO_PROBER_CONFIGURATION
  }, {
    fetch, fetchVideo, scheduler, loadImageElement, decodeBitmap, decodeInWorker
  });
  return { rule34CdnClient, fetch, fetchVideo, scheduler, decodeBitmap, loadImageElement, decodeInWorker };
}

function createDecodableImage(): HTMLImageElement {
  return Object.assign(document.createElement("img"), { decode: vi.fn(() => Promise.resolve()) });
}

function createLoadFindingOnly(okUrl: string, image: HTMLImageElement): LoadImageElement {
  return (url: string): Promise<HTMLImageElement> => (url === okUrl ? Promise.resolve(image) : rejectEveryImage());
}

async function settled<T>(scheduler: MemoryScheduler, pending: Promise<T>): Promise<T> {
  await advanceAndSettle(scheduler, 1_000);
  return pending;
}

function createFetchFindingOnly(okUrl: string): Fetch {
  return (url: string): Promise<Response> => Promise.resolve(new Response(null, { status: url === okUrl ? 200 : 404 }));
}

function media(kind: Media["kind"], locator: string): Media {
  return { kind, locator };
}

describe("Rule34CdnClient", () => {
  test("mints media from a file url", () => {
    expect(setup().rule34CdnClient.mintMediaFromUrl({ url: "https://api-cdn.rule34.xxx/images/1234/a1b2c3.mp4", tags: "" }))
      .toEqual({ kind: "video", locator: "1234/a1b2c3.mp4" });
  });

  test("mints nothing from a url that isn't a Rule34 file", () => {
    expect(setup().rule34CdnClient.mintMediaFromUrl({ url: "https://example.com/a.png", tags: "" })).toBeNull();
  });

  test("mints media from a file's parts", () => {
    expect(setup().rule34CdnClient.mintMediaFromParts({ directory: 1_234, stem: "a1b2c3", extension: "mp4", tags: "" }))
      .toEqual({ kind: "video", locator: "1234/a1b2c3.mp4" });
  });

  test("leaves an unknown extension off the parts' locator, guessing the kind from the tags", () => {
    expect(setup().rule34CdnClient.mintMediaFromParts({ directory: 1_234, stem: "a1b2c3", extension: "webm", tags: "video" }))
      .toEqual({ kind: "video", locator: "1234/a1b2c3" });
  });

  test("resolves media with an extension without asking the host", async() => {
    const { rule34CdnClient, fetch } = setup();
    const knownMedia = media("image", "1234/a1b2c3.png");

    expect(await rule34CdnClient.resolveMedia(knownMedia)).toBe(knownMedia);
    expect(fetch).not.toHaveBeenCalled();
  });

  test("keeps the tag guess for media without an extension, without asking the host", async() => {
    const { rule34CdnClient, fetch } = setup(createFetchFindingOnly("https://rule34.xxx/images/1234/a1b2c3.jpg?fsg"));
    const guessedMedia = media("video", "1234/a1b2c3");

    expect(await rule34CdnClient.resolveMedia(guessedMedia)).toBe(guessedMedia);
    expect(fetch).not.toHaveBeenCalled();
  });

  test("addresses a preview on the thumbnail host", () => {
    expect(setup().rule34CdnClient.previewUrl(media("image", "1234/a1b2c3")))
      .toBe("https://wimg.rule34.xxx/thumbnails//1234/thumbnail_a1b2c3.jpg");
  });

  test("probes a preview's aspect ratio from its thumbnail", async() => {
    const preview = Object.assign(document.createElement("img"), {});

    Object.defineProperties(preview, { naturalWidth: { value: 150 }, naturalHeight: { value: 100 } });
    const { rule34CdnClient } = setup(respondWithBytes, createLoadFindingOnly("https://wimg.rule34.xxx/thumbnails//1234/thumbnail_a1b2c3.jpg", preview));

    expect(await rule34CdnClient.probePreviewAspectRatio(media("image", "1234/a1b2c3"))).toBe(1.5);
  });

  test("addresses an original's display URL by the extension its locator carries", async() => {
    const { rule34CdnClient, fetch } = setup();

    expect(await rule34CdnClient.displayUrl(media("gif", "1234/a1b2c3.png"))).toBe("https://wimg.rule34.xxx/images/1234/a1b2c3.png?fsg");
    expect(fetch).not.toHaveBeenCalled();
  });

  test("addresses a video on its own host and a gif on WIMG", async() => {
    const { rule34CdnClient } = setup();

    expect(await rule34CdnClient.displayUrl(media("video", "1234/a1b2c3"))).toBe("https://ahrimp4.rule34.xxx/images/1234/a1b2c3.mp4");
    expect(await rule34CdnClient.displayUrl(media("gif", "1234/a1b2c3"))).toBe(GIF_ON_WIMG);
  });

  test("addresses a video's image as the jpg beside it", async() => {
    const { rule34CdnClient, fetch } = setup();

    expect(await rule34CdnClient.imageFileUrl(media("video", "1234/a1b2c3.mp4"))).toBe("https://rule34.xxx/images/1234/a1b2c3.jpg?fsg");
    expect(fetch).not.toHaveBeenCalled();
  });

  test("addresses an image or gif as its original", async() => {
    const { rule34CdnClient } = setup();

    expect(await rule34CdnClient.imageFileUrl(media("image", "1234/a1b2c3.png"))).toBe("https://rule34.xxx/images/1234/a1b2c3.png?fsg");
    expect(await rule34CdnClient.imageFileUrl(media("gif", "1234/a1b2c3"))).toBe(GIF_ORIGINAL);
  });

  test("probes an image's extension once", async() => {
    const { rule34CdnClient, fetch, scheduler } = setup(createFetchFindingOnly("https://rule34.xxx/images/1234/a1b2c3.png?fsg"));
    const shown = "https://wimg.rule34.xxx/images/1234/a1b2c3.png?fsg";

    expect(await settled(scheduler, rule34CdnClient.displayUrl(media("image", "1234/a1b2c3")))).toBe(shown);
    expect(await settled(scheduler, rule34CdnClient.displayUrl(media("image", "1234/a1b2c3")))).toBe(shown);
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([
      "https://rule34.xxx/images/1234/a1b2c3.jpeg?fsg",
      "https://rule34.xxx/images/1234/a1b2c3.png?fsg"
    ]);
  });

  test("falls back to jpg when no probe finds the image", async() => {
    const { rule34CdnClient, scheduler } = setup(createFetchFindingOnly(""));

    expect(await settled(scheduler, rule34CdnClient.displayUrl(media("image", "1234/a1b2c3"))))
      .toBe("https://wimg.rule34.xxx/images/1234/a1b2c3.jpg?fsg");
  });

  test("treats a probe the network fails as a miss", async() => {
    const { rule34CdnClient, scheduler } = setup(() => Promise.reject(new TypeError("offline")));

    expect(await settled(scheduler, rule34CdnClient.displayUrl(media("image", "1234/a1b2c3"))))
      .toBe("https://wimg.rule34.xxx/images/1234/a1b2c3.jpg?fsg");
  });

  test("decodes an image from its original", async() => {
    const { rule34CdnClient, fetch } = setup();
    const signal = new AbortController().signal;

    expect(await rule34CdnClient.decodeImage(media("image", "1234/a1b2c3.png"), signal, CONTAIN_DECODE_TARGET)).toBe(DECODED_IMAGE);
    expect(fetch).toHaveBeenCalledExactlyOnceWith("https://rule34.xxx/images/1234/a1b2c3.png?fsg", { signal });
  });

  test("fetches a video original's file through the video fetch, named for its URL, under the signal given", async() => {
    const { rule34CdnClient, fetch, fetchVideo } = setup();
    const signal = new AbortController().signal;
    const file = await rule34CdnClient.fetchOriginal(media("video", "1234/a1b2c3"), signal);

    expect([file.name, await file.text()]).toEqual(["a1b2c3.mp4", "bytes"]);
    expect(fetchVideo).toHaveBeenCalledExactlyOnceWith("https://ahrimp4.rule34.xxx/images/1234/a1b2c3.mp4", { signal });
    expect(fetch).not.toHaveBeenCalled();
  });

  test("fetches an image original's file through the plain fetch", async() => {
    const { rule34CdnClient, fetch, fetchVideo } = setup();
    const file = await rule34CdnClient.fetchOriginal(media("image", "1234/a1b2c3.png"));

    expect(file.name).toBe("a1b2c3.png");
    expect(fetch).toHaveBeenCalledExactlyOnceWith("https://rule34.xxx/images/1234/a1b2c3.png?fsg", { signal: undefined });
    expect(fetchVideo).not.toHaveBeenCalled();
  });

  test("rejects an original its host won't serve", async() => {
    const { rule34CdnClient } = setup(createFetchFindingOnly(""));

    await expect(rule34CdnClient.fetchOriginal(media("video", "1234/a1b2c3"))).rejects.toMatchObject({ reason: "http", status: 404, subject: "https://ahrimp4.rule34.xxx/images/1234/a1b2c3.mp4" });
  });

  test("probes a video's duration at its original", async() => {
    const { rule34CdnClient } = setup();
    const probeSeconds = vi.spyOn(Rule34CdnVideoDurationProber.prototype, "probeSeconds").mockResolvedValue(12);

    expect(await rule34CdnClient.probeDurationSeconds(media("video", "1234/a1b2c3"))).toBe(12);
    expect(probeSeconds).toHaveBeenCalledExactlyOnceWith("https://ahrimp4.rule34.xxx/images/1234/a1b2c3.mp4");
    probeSeconds.mockRestore();
  });

  test("decodes a video's image from the jpg beside it", async() => {
    const { rule34CdnClient, fetch } = setup();
    const signal = new AbortController().signal;

    expect(await rule34CdnClient.decodeImage(media("video", "1234/a1b2c3"), signal, CONTAIN_DECODE_TARGET)).toBe(DECODED_IMAGE);
    expect(fetch).toHaveBeenCalledExactlyOnceWith("https://rule34.xxx/images/1234/a1b2c3.jpg?fsg", { signal });
  });

  test("decodes an image to the size and fit asked for", async() => {
    const { rule34CdnClient, decodeInWorker } = setup();
    const signal = new AbortController().signal;

    await rule34CdnClient.decodeImage(media("image", "1234/a1b2c3.png"), signal, COVER_DECODE_TARGET);
    expect(decodeInWorker).toHaveBeenCalledExactlyOnceWith("https://rule34.xxx/images/1234/a1b2c3.png?fsg", signal, COVER_DECODE_TARGET);
  });

  test("loads an original from WIMG, decoded", async() => {
    const image = createDecodableImage();
    const { rule34CdnClient, loadImageElement } = setup(respondWithBytes, createLoadFindingOnly(GIF_ON_WIMG, image));
    const signal = new AbortController().signal;

    expect(await rule34CdnClient.loadOriginal(media("gif", "1234/a1b2c3"), signal)).toBe(image);
    expect(loadImageElement).toHaveBeenCalledExactlyOnceWith(GIF_ON_WIMG, signal);
    expect(image.decode).toHaveBeenCalledOnce();
  });
});
