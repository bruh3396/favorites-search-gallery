import { describe, expect, test } from "vitest";
import { createPost } from "@/testing/post";
import { putCurrentFirst } from "@/core/features/lightbox/media/media_item_utilities";

const FIRST = createPost({ id: "1" });
const SECOND = createPost({ id: "2" });
const THIRD = createPost({ id: "3" });

describe("putCurrentFirst", () => {
  test("moves the current item to the front and keeps the rest in order", () => {
    expect(putCurrentFirst([FIRST, SECOND, THIRD], THIRD)).toEqual([THIRD, FIRST, SECOND]);
  });

  test("matches the current item by id", () => {
    expect(putCurrentFirst([FIRST, SECOND], createPost({ id: "2" }))).toEqual([SECOND, FIRST]);
  });

  test("returns the items unchanged when the current item isn't among them", () => {
    const posts = [FIRST, SECOND];

    expect(putCurrentFirst(posts, THIRD)).toBe(posts);
    expect(putCurrentFirst(posts, undefined)).toBe(posts);
  });
});
