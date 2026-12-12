import { Mock, describe, expect, test, vi } from "vitest";
import { PostListPage } from "@/core/domain/post_list/post_list_page";
import { Rule34HostPostList } from "@/adapters/rule34/ports/host_post_list/rule34_host_post_list";
import { createPost } from "@/testing/post";

interface Rule34Document {
  readSearchQuery: () => string;
  readPostListPageIndex: () => number;
  reflectPostListPage: Mock<(pageIndex: number) => void>;
  setPaginatorVisible: Mock<(visible: boolean) => void>;
  setSidebarVisible: Mock<(visible: boolean) => void>;
}

interface Setup {
  hostPostList: Rule34HostPostList;
  readPostListPage: Mock<(pageIndex: number) => PostListPage>;
  rule34Document: Rule34Document;
}

const LANDING_PAGE: PostListPage = { posts: [createPost({ id: "1" })], isLast: false };

function setup(): Setup {
  const readPostListPage = vi.fn((): PostListPage => LANDING_PAGE);
  const rule34Client = {
    readPostListPage,
    postListPageUrl: (searchQuery: string, pageIndex: number): string => `https://example.com/?tags=${searchQuery}&page=${pageIndex}`
  };
  const rule34Document: Rule34Document = {
    readSearchQuery: (): string => "apple banana",
    readPostListPageIndex: (): number => 2,
    reflectPostListPage: vi.fn(),
    setPaginatorVisible: vi.fn(),
    setSidebarVisible: vi.fn()
  };
  return { hostPostList: new Rule34HostPostList({ rule34Client, rule34Document }), readPostListPage, rule34Document };
}

describe("Rule34HostPostList", () => {
  test("reads the page the browser opened", () => {
    const { hostPostList } = setup();

    expect([hostPostList.initialPageIndex, hostPostList.readInitialPage()]).toEqual([2, LANDING_PAGE]);
  });

  test("reads the native page once, when constructed", () => {
    const { hostPostList, readPostListPage } = setup();

    hostPostList.readInitialPage();
    hostPostList.readInitialPage();
    expect(readPostListPage).toHaveBeenCalledExactlyOnceWith(2);
  });

  test("reports the search the browser opened", () => {
    expect(setup().hostPostList.searchQuery).toBe("apple banana");
  });

  test("addresses a page of the same search", () => {
    expect(setup().hostPostList.pageUrl(5)).toBe("https://example.com/?tags=apple banana&page=5");
  });

  test("reflects a page on the site's paginator and address", () => {
    const { hostPostList, rule34Document } = setup();

    hostPostList.reflectPage(3);
    expect(rule34Document.reflectPostListPage.mock.calls).toEqual([[3]]);
  });

  test("shows and hides the site's paginator", () => {
    const { hostPostList, rule34Document } = setup();

    hostPostList.setPaginatorVisible(false);
    hostPostList.setPaginatorVisible(true);
    expect(rule34Document.setPaginatorVisible.mock.calls).toEqual([[false], [true]]);
  });

  test("shows and hides the site's sidebar", () => {
    const { hostPostList, rule34Document } = setup();

    hostPostList.setSidebarVisible(false);
    hostPostList.setSidebarVisible(true);
    expect(rule34Document.setSidebarVisible.mock.calls).toEqual([[false], [true]]);
  });
});
