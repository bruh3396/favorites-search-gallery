import { PostListService, createPostListService } from "@/core/features/post_list/post_list_service";
import { describe, expect, test } from "vitest";
import { MemoryRemotePostList } from "@/adapters/memory/ports/remote_post_list/memory_remote_post_list";
import { Post } from "@/core/domain/post/post";
import { createPost } from "@/testing/post";

const FIRST = createPost({ id: "1" });
const SECOND = createPost({ id: "2" });

function setup(posts: Post[] = [FIRST, SECOND]): PostListService {
  return createPostListService({
    remotePostList: new MemoryRemotePostList({ pageSize: 2, initialPageIndex: 0 }, { readPosts: () => posts })
  });
}

describe("createPostListService", () => {
  test("shows the initial page", () => {
    expect(setup().page.value.posts).toEqual([FIRST, SECOND]);
  });

  describe("showPage", () => {
    test("shows the page asked for", async() => {
      const postListService = setup([FIRST, SECOND, createPost({ id: "3" })]);

      await postListService.showPage(1);
      expect(postListService.page.value.posts.map(post => post.id)).toEqual(["3"]);
    });
  });
});
