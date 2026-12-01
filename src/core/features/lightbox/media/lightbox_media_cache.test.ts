import { describe, expect, test, vi } from "vitest";
import { LightboxMediaCache } from "@/core/features/lightbox/media/lightbox_media_cache";
import { Media } from "@/core/domain/media/media";
import { MediaKind } from "@/core/domain/media/media_kind";
import { Post } from "@/core/domain/post/post";
import { createPost } from "@/testing/post";
import { doNothing } from "@/core/utils/function/function_utilities";
import { flushMicrotasks } from "@/testing/microtask_utilities";

interface Load {
  readonly media: Media;
  readonly signal: AbortSignal;
  readonly resolve: (value: string) => void;
  readonly reject: (error: unknown) => void;
}

function createItem(postId: string, kind: MediaKind = "image"): Post {
  return createPost({ id: postId, media: { kind, locator: postId } });
}

function setup(limits: { capacity?: number; costLimit?: number } = {}): { lightboxMediaCache: LightboxMediaCache<string>; loads: Load[]; released: string[] } {
  const loads: Load[] = [];
  const released: string[] = [];
  const lightboxMediaCache = new LightboxMediaCache<string>(
    { kind: "image", ...limits },
    {
      load: (media, signal): Promise<string> => new Promise((resolve, reject) => loads.push({ media, signal, resolve, reject })),
      release: (value): number => released.push(value),
      measureCost: (value): number => value.length
    }
  );
  return { lightboxMediaCache, loads, released };
}

async function pinLoaded(
  { lightboxMediaCache, loads }: Pick<ReturnType<typeof setup>, "lightboxMediaCache" | "loads">,
  postId: string,
  value: string
): Promise<void> {
  lightboxMediaCache.pin([createItem(postId)]);
  await flushMicrotasks();
  loads.at(-1)?.resolve(value);
  await flushMicrotasks();
}

describe("LightboxMediaCache", () => {
  describe("pin", () => {
    test("loads only items of its kind", async() => {
      const { lightboxMediaCache, loads } = setup();

      lightboxMediaCache.pin([createItem("1"), createItem("2", "video"), createItem("3")]);
      await flushMicrotasks();
      loads[0].resolve("one");
      await flushMicrotasks();
      expect(loads.map(load => load.media.locator)).toEqual(["1", "3"]);
    });

    test("loads the first item before the others", async() => {
      const { lightboxMediaCache, loads } = setup();

      lightboxMediaCache.pin([createItem("1"), createItem("2"), createItem("3")]);
      await flushMicrotasks();
      expect(loads.map(load => load.media.locator)).toEqual(["1"]);
      loads[0].reject(new Error("unreadable"));
      await flushMicrotasks();
      expect(loads.map(load => load.media.locator)).toEqual(["1", "2", "3"]);
    });

    test("doesn't hold the others back behind a first item already loaded", async() => {
      const { lightboxMediaCache, loads } = setup();

      await pinLoaded({ lightboxMediaCache, loads }, "1", "one");
      lightboxMediaCache.pin([createItem("1"), createItem("2")]);
      await flushMicrotasks();
      expect(loads.map(load => load.media.locator)).toEqual(["1", "2"]);
    });

    test("doesn't load an item it stopped pinning while it waited", async() => {
      const { lightboxMediaCache, loads } = setup();

      lightboxMediaCache.pin([createItem("1"), createItem("2")]);
      lightboxMediaCache.pin([createItem("1")]);
      await flushMicrotasks();
      loads[0].resolve("one");
      await flushMicrotasks();
      expect(loads.map(load => load.media.locator)).toEqual(["1"]);
    });

    test("pins only the first items up to its capacity", async() => {
      const { lightboxMediaCache, loads } = setup({ capacity: 1 });

      lightboxMediaCache.pin([createItem("1"), createItem("2")]);
      await flushMicrotasks();
      expect(loads.map(load => load.media.locator)).toEqual(["1"]);
    });

    test("publishes a loaded value under the item's id", async() => {
      const { lightboxMediaCache, loads } = setup();

      await pinLoaded({ lightboxMediaCache, loads }, "1", "one");
      expect(lightboxMediaCache.loaded.value).toEqual(new Map([["1", "one"]]));
    });

    test("doesn't load an item again while it's loading or loaded", async() => {
      const { lightboxMediaCache, loads } = setup();

      lightboxMediaCache.pin([createItem("1")]);
      lightboxMediaCache.pin([createItem("1")]);
      await flushMicrotasks();
      loads[0].resolve("one");
      await flushMicrotasks();
      lightboxMediaCache.pin([createItem("1")]);
      await flushMicrotasks();
      expect(loads).toHaveLength(1);
    });

    test("keeps a loaded item it no longer pins while under its limits", async() => {
      const { lightboxMediaCache, loads, released } = setup({ capacity: 2 });

      await pinLoaded({ lightboxMediaCache, loads }, "1", "one");
      await pinLoaded({ lightboxMediaCache, loads }, "2", "two");
      expect([...lightboxMediaCache.loaded.value.keys()]).toEqual(["1", "2"]);
      expect(released).toEqual([]);
    });

    test("evicts and releases the oldest item to make room at its capacity", async() => {
      const { lightboxMediaCache, loads, released } = setup({ capacity: 2 });

      await pinLoaded({ lightboxMediaCache, loads }, "1", "one");
      await pinLoaded({ lightboxMediaCache, loads }, "2", "two");
      await pinLoaded({ lightboxMediaCache, loads }, "3", "three");
      expect([...lightboxMediaCache.loaded.value.keys()]).toEqual(["2", "3"]);
      expect(released).toEqual(["one"]);
    });

    test("frees a slot before a load starts, so a fixed pool of values never runs dry", async() => {
      const { lightboxMediaCache, loads, released } = setup({ capacity: 2 });

      await pinLoaded({ lightboxMediaCache, loads }, "1", "one");
      await pinLoaded({ lightboxMediaCache, loads }, "2", "two");
      lightboxMediaCache.pin([createItem("3")]);
      expect([...lightboxMediaCache.loaded.value.keys()]).toEqual(["2"]);
      expect(released).toEqual(["one"]);
      await flushMicrotasks();
      expect(loads.map(load => load.media.locator)).toEqual(["1", "2", "3"]);
    });

    test("counts a loaded item pinned first as the newest", async() => {
      const { lightboxMediaCache, loads, released } = setup({ capacity: 2 });

      await pinLoaded({ lightboxMediaCache, loads }, "1", "one");
      await pinLoaded({ lightboxMediaCache, loads }, "2", "two");
      lightboxMediaCache.pin([createItem("1")]);
      await pinLoaded({ lightboxMediaCache, loads }, "3", "three");
      expect([...lightboxMediaCache.loaded.value.keys()]).toEqual(["1", "3"]);
      expect(released).toEqual(["two"]);
    });

    test("evicts the oldest items over its cost limit, but never one it pins", async() => {
      const { lightboxMediaCache, loads, released } = setup({ costLimit: 3 });

      lightboxMediaCache.pin([createItem("1"), createItem("2")]);
      await flushMicrotasks();
      loads[0].resolve("one");
      await flushMicrotasks();
      loads[1].resolve("two");
      await flushMicrotasks();
      expect(lightboxMediaCache.loaded.value.size).toBe(2);
      await pinLoaded({ lightboxMediaCache, loads }, "3", "three");
      expect([...lightboxMediaCache.loaded.value.keys()]).toEqual(["3"]);
      expect(released).toEqual(["one", "two"]);
    });

    test("aborts a load no longer pinned, and releases what it brings anyway", async() => {
      const { lightboxMediaCache, loads, released } = setup();

      lightboxMediaCache.pin([createItem("1")]);
      await flushMicrotasks();
      lightboxMediaCache.pin([]);
      expect(loads[0].signal.aborted).toBe(true);
      loads[0].resolve("one");
      await flushMicrotasks();
      expect(lightboxMediaCache.loaded.value.size).toBe(0);
      expect(released).toEqual(["one"]);
    });

    test("doesn't start a load unpinned before it began", async() => {
      const { lightboxMediaCache, loads } = setup();

      lightboxMediaCache.pin([createItem("1")]);
      lightboxMediaCache.pin([]);
      await flushMicrotasks();
      expect(loads).toHaveLength(0);
    });

    test("logs a failed load and tries again on the next pin", async() => {
      const { lightboxMediaCache, loads } = setup();
      const logError = vi.spyOn(console, "error").mockImplementation(doNothing);

      lightboxMediaCache.pin([createItem("1")]);
      await flushMicrotasks();
      loads[0].reject(new Error("offline"));
      await flushMicrotasks();
      lightboxMediaCache.pin([createItem("1")]);
      await flushMicrotasks();
      expect(logError).toHaveBeenCalledOnce();
      expect(loads).toHaveLength(2);
      logError.mockRestore();
    });

    test("stays quiet about a load that fails after being aborted", async() => {
      const { lightboxMediaCache, loads } = setup();
      const logError = vi.spyOn(console, "error").mockImplementation(doNothing);

      lightboxMediaCache.pin([createItem("1")]);
      await flushMicrotasks();
      lightboxMediaCache.pin([]);
      loads[0].reject(new Error("aborted"));
      await flushMicrotasks();
      expect(logError).not.toHaveBeenCalled();
      logError.mockRestore();
    });
  });

  describe("reload", () => {
    test("loads the item again, publishing its old value until the new one lands", async() => {
      const { lightboxMediaCache, loads, released } = setup();

      await pinLoaded({ lightboxMediaCache, loads }, "1", "one");
      lightboxMediaCache.reload("1");
      await flushMicrotasks();
      expect(loads).toHaveLength(2);
      expect(lightboxMediaCache.loaded.value).toEqual(new Map([["1", "one"]]));
      loads[1].resolve("new one");
      await flushMicrotasks();
      expect(lightboxMediaCache.loaded.value).toEqual(new Map([["1", "new one"]]));
      expect(released).toEqual(["one"]);
    });

    test("releases everything else, then loads what it pins again", async() => {
      const { lightboxMediaCache, loads, released } = setup();

      lightboxMediaCache.pin([createItem("1"), createItem("2")]);
      await flushMicrotasks();
      loads[0].resolve("one");
      await flushMicrotasks();
      loads[1].resolve("two");
      await flushMicrotasks();
      lightboxMediaCache.reload("1");
      expect([...lightboxMediaCache.loaded.value.keys()]).toEqual(["1"]);
      expect(released).toEqual(["two"]);
      await flushMicrotasks();
      loads[2].resolve("new one");
      await flushMicrotasks();
      expect(loads.map(load => load.media.locator)).toEqual(["1", "2", "1", "2"]);
    });

    test("aborts loads in progress and starts them again", async() => {
      const { lightboxMediaCache, loads } = setup();

      lightboxMediaCache.pin([createItem("1")]);
      await flushMicrotasks();
      lightboxMediaCache.reload("1");
      await flushMicrotasks();
      expect(loads[0].signal.aborted).toBe(true);
      expect(loads).toHaveLength(2);
    });

    test("loads the item again after being reloaded twice", async() => {
      const { lightboxMediaCache, loads } = setup();

      await pinLoaded({ lightboxMediaCache, loads }, "1", "one");
      lightboxMediaCache.reload("1");
      await flushMicrotasks();
      lightboxMediaCache.reload("1");
      await flushMicrotasks();
      expect(loads[1].signal.aborted).toBe(true);
      loads[2].resolve("newest one");
      await flushMicrotasks();
      expect(lightboxMediaCache.loaded.value).toEqual(new Map([["1", "newest one"]]));
    });

    test("keeps the old value when loading it again fails", async() => {
      const { lightboxMediaCache, loads } = setup();
      const logError = vi.spyOn(console, "error").mockImplementation(doNothing);

      await pinLoaded({ lightboxMediaCache, loads }, "1", "one");
      lightboxMediaCache.reload("1");
      await flushMicrotasks();
      loads[1].reject(new Error("offline"));
      await flushMicrotasks();
      expect(lightboxMediaCache.loaded.value).toEqual(new Map([["1", "one"]]));
      expect(logError).toHaveBeenCalledOnce();
      logError.mockRestore();
    });
  });

  describe("dispose", () => {
    test("releases everything loaded", async() => {
      const { lightboxMediaCache, loads, released } = setup();

      lightboxMediaCache.pin([createItem("1"), createItem("2")]);
      await flushMicrotasks();
      loads[0].resolve("1");
      await flushMicrotasks();
      loads[1].resolve("2");
      await flushMicrotasks();
      lightboxMediaCache.dispose();
      expect(lightboxMediaCache.loaded.value.size).toBe(0);
      expect(released).toEqual(["1", "2"]);
    });

    test("releases loaded items it no longer pins, and aborts loads in progress", async() => {
      const { lightboxMediaCache, loads, released } = setup();

      await pinLoaded({ lightboxMediaCache, loads }, "1", "one");
      lightboxMediaCache.pin([createItem("2")]);
      await flushMicrotasks();
      lightboxMediaCache.dispose();
      expect(lightboxMediaCache.loaded.value.size).toBe(0);
      expect(released).toEqual(["one"]);
      expect(loads[1].signal.aborted).toBe(true);
    });
  });

  test("defaults to releasing nothing", async() => {
    const loads: ((value: string) => void)[] = [];
    const lightboxMediaCache = new LightboxMediaCache<string>({ kind: "image" }, { load: (): Promise<string> => new Promise(resolve => loads.push(resolve)) });

    lightboxMediaCache.pin([createItem("1")]);
    await flushMicrotasks();
    loads[0]("one");
    await flushMicrotasks();
    expect(() => lightboxMediaCache.dispose()).not.toThrow();
  });
});
