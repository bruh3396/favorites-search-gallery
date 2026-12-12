import { describe, expect, test } from "vitest";
import { Post } from "@/core/domain/post/post";
import { PostListFeedSequence } from "@/core/app/post_list/feed/post_list_feed_sequence";
import { Signal } from "@/core/utils/reactive/signal";
import { createPost } from "@/testing/post";

const [A, B, C, D, E] = ["a", "b", "c", "d", "e"].map(id => createPost({ id }));

function setup(
  loadedPosts: readonly Post[],
  { firstLoadedPageIndex = 0, earlierPosts = [], laterPosts = [] }: { firstLoadedPageIndex?: number; earlierPosts?: Post[]; laterPosts?: Post[] } = {}
): { postListFeedSequence: PostListFeedSequence } {
  const posts = new Signal<readonly Post[]>(loadedPosts);
  const firstLoadedPageIndexSignal = new Signal(firstLoadedPageIndex);
  const postListFeed = {
    posts,
    firstLoadedPageIndex: firstLoadedPageIndexSignal,
    extendStart: (): Promise<void> => {
      if (earlierPosts.length > 0) {
        posts.value = [...earlierPosts, ...posts.peek()];
        firstLoadedPageIndexSignal.value -= 1;
      }
      return Promise.resolve();
    },
    extendEnd: (): Promise<void> => {
      posts.value = [...posts.peek(), ...laterPosts];
      return Promise.resolve();
    }
  };
  return { postListFeedSequence: new PostListFeedSequence({ pageSize: 2 }, { postListFeed }) };
}

describe("PostListFeedSequence", () => {
  describe("getNext", () => {
    test("steps to the next loaded post", async() => {
      expect(await setup([A, B]).postListFeedSequence.getNext(A)).toBe(B);
    });

    test("extends the feed past its last post", async() => {
      expect(await setup([A, B], { laterPosts: [C, D] }).postListFeedSequence.getNext(B)).toBe(C);
    });

    test("ends past the last post when nothing more loads", async() => {
      expect(await setup([A, B]).postListFeedSequence.getNext(B)).toBeUndefined();
    });

    test("names nothing after a post outside the feed", async() => {
      expect(await setup([A, B]).postListFeedSequence.getNext(E)).toBeUndefined();
    });
  });

  describe("getPrevious", () => {
    test("steps to the previous loaded post", async() => {
      expect(await setup([A, B]).postListFeedSequence.getPrevious(B)).toBe(A);
    });

    test("extends the feed before its first post", async() => {
      expect(await setup([C, D], { firstLoadedPageIndex: 1, earlierPosts: [A, B] }).postListFeedSequence.getPrevious(C)).toBe(B);
    });

    test("ends before the first post when nothing more loads", async() => {
      expect(await setup([A, B]).postListFeedSequence.getPrevious(A)).toBeUndefined();
    });
  });

  describe("getNeighbors", () => {
    test("names the nearest loaded posts around a post, without the post itself", async() => {
      const neighborPosts = await setup([A, B, C, D, E]).postListFeedSequence.getNeighbors(C, 2);

      expect([neighborPosts.length, neighborPosts]).toEqual([2, expect.arrayContaining([B, D])]);
    });
  });

  describe("positionOf", () => {
    test("counts from the first page, not the first loaded one", () => {
      expect(setup([C, D], { firstLoadedPageIndex: 1 }).postListFeedSequence.positionOf(D)).toEqual({ index: 3, total: undefined });
    });

    test("stays the same once the page before is added in front", async() => {
      const { postListFeedSequence } = setup([C, D], { firstLoadedPageIndex: 1, earlierPosts: [A, B] });
      const mediaSequencePositions = [postListFeedSequence.positionOf(C)];

      await postListFeedSequence.getPrevious(C);
      mediaSequencePositions.push(postListFeedSequence.positionOf(C));
      expect(mediaSequencePositions).toEqual([{ index: 2, total: undefined }, { index: 2, total: undefined }]);
    });

    test("gives no position for a post outside the feed", () => {
      expect(setup([A, B]).postListFeedSequence.positionOf(E)).toBeUndefined();
    });
  });
});
