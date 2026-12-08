import { describe, expect, test } from "vitest";
import { createPosts } from "@/testing/post";
import { listPinnedItems } from "@/core/features/lightbox/media/preloading/pinned_items_lister";

const POSTS = createPosts("1", "2", "3", "4");

describe("listPinnedItems", () => {
  test("pins only the prefetched items while the lightbox isn't shown", () => {
    expect(listPinnedItems([POSTS[0], POSTS[1]], [POSTS[2]], { shown: false })).toEqual([POSTS[2]]);
  });

  test("pins the retained items, then the prefetched ones, while the lightbox is shown", () => {
    expect(listPinnedItems([POSTS[0], POSTS[1]], [POSTS[2], POSTS[3]], { shown: true })).toEqual([POSTS[0], POSTS[1], POSTS[2], POSTS[3]]);
  });

  test("pins an item in both lists once, where it is retained", () => {
    expect(listPinnedItems([POSTS[0], POSTS[1]], [POSTS[1], POSTS[2]], { shown: true })).toEqual([POSTS[0], POSTS[1], POSTS[2]]);
  });
});
