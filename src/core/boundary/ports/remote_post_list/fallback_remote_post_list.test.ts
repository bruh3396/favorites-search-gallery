import { Mock, describe, expect, test, vi } from "vitest";
import { FallbackRemotePostList } from "@/core/boundary/ports/remote_post_list/fallback_remote_post_list";
import { PostListPage } from "@/core/domain/post_list/post_list_page";
import { PostListUnavailableError } from "@/core/boundary/ports/remote_post_list/post_list_unavailable_error";
import { createPost } from "@/testing/post";

type FetchPage = Mock<(searchQuery: string, index: number, onRetry: () => void) => Promise<PostListPage>>;

const SEARCH_QUERY = "apple";

function createFetchPage(id: string): FetchPage {
  return vi.fn(() => Promise.resolve({ posts: [createPost({ id })], isLast: false }));
}

function setup(): { remotePostList: FallbackRemotePostList; primary: FetchPage; fallback: FetchPage } {
  const primary = createFetchPage("1");
  const fallback = createFetchPage("2");
  return {
    remotePostList: new FallbackRemotePostList({ primaryRemotePostList: { fetchPage: primary }, fallbackRemotePostList: { fetchPage: fallback } }),
    primary,
    fallback
  };
}

function ignoreRetry(): void { }

describe("FallbackRemotePostList", () => {
  test("delivers the primary's page", async() => {
    const { remotePostList, fallback } = setup();

    expect((await remotePostList.fetchPage(SEARCH_QUERY, 3, ignoreRetry)).posts[0].id).toBe("1");
    expect(fallback).not.toHaveBeenCalled();
  });

  test("asks the fallback for a page the primary can't serve", async() => {
    const { remotePostList, primary, fallback } = setup();

    primary.mockRejectedValueOnce(new PostListUnavailableError());

    expect((await remotePostList.fetchPage(SEARCH_QUERY, 3, ignoreRetry)).posts[0].id).toBe("2");
    expect(fallback).toHaveBeenCalledWith(SEARCH_QUERY, 3, ignoreRetry);
  });

  test("passes on any other failure without asking the fallback", async() => {
    const { remotePostList, primary, fallback } = setup();

    primary.mockRejectedValueOnce(new Error("down"));

    await expect(remotePostList.fetchPage(SEARCH_QUERY, 3, ignoreRetry)).rejects.toThrow("down");
    expect(fallback).not.toHaveBeenCalled();
  });
});
