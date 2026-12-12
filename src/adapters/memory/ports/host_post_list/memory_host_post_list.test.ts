import { describe, expect, test } from "vitest";
import { MemoryClient } from "@/adapters/memory/client/memory_client";
import { MemoryHostPostList } from "@/adapters/memory/ports/host_post_list/memory_host_post_list";
import { createPost } from "@/testing/post";

function createHostPostList(initialPageIndex = 1): MemoryHostPostList {
  const memoryClient = new MemoryClient(["1", "2", "3", "4", "5"].map(id => createPost({ id })));
  return new MemoryHostPostList({ pageSize: 2, initialPageIndex }, memoryClient);
}

describe("MemoryHostPostList", () => {
  test("reads the configured initial page", () => {
    const hostPostList = createHostPostList();
    const postListPage = hostPostList.readInitialPage();

    expect(hostPostList.initialPageIndex).toBe(1);
    expect(postListPage.posts.map(post => post.id)).toEqual(["3", "4"]);
    expect(postListPage.isLast).toBe(false);
    expect(hostPostList.readInitialPage()).toBe(postListPage);
  });

  test("reads a short initial page as the last", () => {
    expect(createHostPostList(2).readInitialPage().isLast).toBe(true);
  });

  test("addresses each page by its index", () => {
    expect(createHostPostList().pageUrl(2)).toBe("#page-2");
  });

  test("remembers the page it last reflected", () => {
    const hostPostList = createHostPostList();

    expect(hostPostList.reflectedPageIndex).toBeNull();
    hostPostList.reflectPage(2);
    expect(hostPostList.reflectedPageIndex).toBe(2);
  });

  test("remembers whether its paginator is visible", () => {
    const hostPostList = createHostPostList();

    expect(hostPostList.paginatorVisible).toBe(true);
    hostPostList.setPaginatorVisible(false);
    expect(hostPostList.paginatorVisible).toBe(false);
  });

  test("remembers whether its sidebar is visible", () => {
    const hostPostList = createHostPostList();

    expect(hostPostList.sidebarVisible).toBe(true);
    hostPostList.setSidebarVisible(false);
    expect(hostPostList.sidebarVisible).toBe(false);
  });
});
