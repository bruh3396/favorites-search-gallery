import { describe, expect, test } from "vitest";
import { MemoryClient } from "@/adapters/memory/client/memory_client";
import { MemoryRemotePages } from "@/adapters/memory/ports/remote_pages/memory_remote_pages";
import { createPost } from "@/testing/post";

function createRemotePages(): MemoryRemotePages {
  return new MemoryRemotePages(new MemoryClient([createPost({ id: "1" })]));
}

describe("MemoryRemotePages", () => {
  test("gives a post's URL as an in-page anchor", () => {
    expect(createRemotePages().postUrl("7")).toBe("#post-7");
  });

  test("gives a search's URL as an in-page anchor", () => {
    expect(createRemotePages().searchUrl("apple banana")).toBe("#search-apple%20banana");
  });

  test("gives a tag's wiki URL as an in-page anchor", () => {
    expect(createRemotePages().wikiUrl("apple banana")).toBe("#wiki-apple%20banana");
  });

  test("gives the site's account, posts, pools, and forum pages as in-page anchors", () => {
    const remotePages = createRemotePages();

    expect([remotePages.accountUrl(), remotePages.postsUrl(), remotePages.favoritesUrl("9"), remotePages.poolsUrl(), remotePages.forumUrl()])
      .toEqual(["#account", "#posts", "#favorites-9", "#pools", "#forum"]);
  });

  test("finds no API credentials", async() => {
    expect(await createRemotePages().fetchApiCredentials()).toBeUndefined();
  });

  test("says a post exists only when memory holds it", async() => {
    expect([await createRemotePages().postExists("1"), await createRemotePages().postExists("2")]).toEqual([true, false]);
  });
});
