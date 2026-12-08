import { describe, expect, test, vi } from "vitest";
import { LightboxPrefetchList } from "@/core/features/lightbox/media/preloading/lightbox_prefetch_list";
import { MediaSequence } from "@/core/features/lightbox/navigation/media_sequence";
import { Post } from "@/core/domain/post/post";
import { createPosts } from "@/testing/post";
import { flushMicrotasks } from "@/testing/microtask_utilities";

const POSTS = createPosts("1", "2", "3", "4");

function setup(capacity = 3): {
  lightboxPrefetchList: LightboxPrefetchList<Post>;
  mediaSequence: MediaSequence<Post>;
  getNeighbors: ReturnType<typeof vi.fn<MediaSequence<Post>["getNeighbors"]>>;
  resolveNeighbors: ((posts: readonly Post[]) => void)[];
} {
  const resolveNeighbors: ((posts: readonly Post[]) => void)[] = [];
  const getNeighbors = vi.fn<MediaSequence<Post>["getNeighbors"]>(() => {
    const { promise, resolve } = Promise.withResolvers<readonly Post[]>();

    resolveNeighbors.push(resolve);
    return promise;
  });
  const mediaSequence: MediaSequence<Post> = { getNext: vi.fn(), getPrevious: vi.fn(), getNeighbors, positionOf: vi.fn() };
  return { lightboxPrefetchList: new LightboxPrefetchList<Post>({ capacity }), mediaSequence, getNeighbors, resolveNeighbors };
}

describe("LightboxPrefetchList", () => {
  test("starts empty", () => {
    expect(setup().lightboxPrefetchList.items.value).toEqual([]);
  });

  describe("prefetch", () => {
    test("lists the item and as many of its neighbours as fit", async() => {
      const { lightboxPrefetchList, mediaSequence, getNeighbors, resolveNeighbors } = setup(3);

      lightboxPrefetchList.prefetch(mediaSequence, POSTS[1]);
      expect(getNeighbors).toHaveBeenCalledWith(POSTS[1], 2);
      resolveNeighbors[0]([POSTS[0], POSTS[2]]);
      await flushMicrotasks();
      expect(lightboxPrefetchList.items.value).toEqual([POSTS[1], POSTS[0], POSTS[2]]);
    });

    test("replaces what an earlier item listed", async() => {
      const { lightboxPrefetchList, mediaSequence, resolveNeighbors } = setup();

      lightboxPrefetchList.prefetch(mediaSequence, POSTS[1]);
      resolveNeighbors[0]([POSTS[0], POSTS[2]]);
      await flushMicrotasks();
      lightboxPrefetchList.prefetch(mediaSequence, POSTS[3]);
      resolveNeighbors[1]([POSTS[2]]);
      await flushMicrotasks();
      expect(lightboxPrefetchList.items.value).toEqual([POSTS[3], POSTS[2]]);
    });

    test("drops neighbours that arrive after a newer item was asked for", async() => {
      const { lightboxPrefetchList, mediaSequence, resolveNeighbors } = setup();

      lightboxPrefetchList.prefetch(mediaSequence, POSTS[1]);
      lightboxPrefetchList.prefetch(mediaSequence, POSTS[3]);
      resolveNeighbors[1]([POSTS[2]]);
      resolveNeighbors[0]([POSTS[0], POSTS[2]]);
      await flushMicrotasks();
      expect(lightboxPrefetchList.items.value).toEqual([POSTS[3], POSTS[2]]);
    });

    test("publishes nothing new when the same item lists the same neighbours", async() => {
      const { lightboxPrefetchList, mediaSequence, resolveNeighbors } = setup();

      lightboxPrefetchList.prefetch(mediaSequence, POSTS[1]);
      resolveNeighbors[0]([POSTS[0], POSTS[2]]);
      await flushMicrotasks();
      const currentItems = lightboxPrefetchList.items.value;

      lightboxPrefetchList.prefetch(mediaSequence, POSTS[1]);
      resolveNeighbors[1]([POSTS[0], POSTS[2]]);
      await flushMicrotasks();
      expect(lightboxPrefetchList.items.value).toBe(currentItems);
    });
  });

  describe("cancel", () => {
    test("empties the list", async() => {
      const { lightboxPrefetchList, mediaSequence, resolveNeighbors } = setup();

      lightboxPrefetchList.prefetch(mediaSequence, POSTS[1]);
      resolveNeighbors[0]([POSTS[0], POSTS[2]]);
      await flushMicrotasks();
      lightboxPrefetchList.cancel();
      expect(lightboxPrefetchList.items.value).toEqual([]);
    });

    test("drops neighbours that arrive after it", async() => {
      const { lightboxPrefetchList, mediaSequence, resolveNeighbors } = setup();

      lightboxPrefetchList.prefetch(mediaSequence, POSTS[1]);
      lightboxPrefetchList.cancel();
      resolveNeighbors[0]([POSTS[0], POSTS[2]]);
      await flushMicrotasks();
      expect(lightboxPrefetchList.items.value).toEqual([]);
    });

    test("publishes nothing new when the list is already empty", () => {
      const { lightboxPrefetchList } = setup();
      const currentItems = lightboxPrefetchList.items.value;

      lightboxPrefetchList.cancel();
      expect(lightboxPrefetchList.items.value).toBe(currentItems);
    });
  });
});
