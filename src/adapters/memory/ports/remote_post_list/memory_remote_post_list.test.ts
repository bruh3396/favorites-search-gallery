import { describe, expect, test } from "vitest";
import { MemoryClient } from "@/adapters/memory/client/memory_client";
import { MemoryRemotePostList } from "@/adapters/memory/ports/remote_post_list/memory_remote_post_list";
import { createPost } from "@/testing/post";

async function pageAt(index: number): Promise<{ postIds: string[]; isLast: boolean }> {
  const memoryClient = new MemoryClient(["1", "2", "3", "4", "5"].map(id => createPost({ id })));
  const postListPage = await new MemoryRemotePostList({ pageSize: 2 }, memoryClient).fetchPage("", index);
  return { postIds: postListPage.posts.map(post => post.id), isLast: postListPage.isLast };
}

describe("MemoryRemotePostList", () => {
  test("serves each page of posts in order, marking the page that holds the last post", async() => {
    expect(await pageAt(0)).toEqual({ postIds: ["1", "2"], isLast: false });
    expect(await pageAt(2)).toEqual({ postIds: ["5"], isLast: true });
    expect(await pageAt(3)).toEqual({ postIds: [], isLast: true });
  });
});
