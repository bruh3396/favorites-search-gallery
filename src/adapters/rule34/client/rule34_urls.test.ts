import { describe, expect, test } from "vitest";
import { RULE34_URLS } from "@/adapters/rule34/client/rule34_urls";

describe("RULE34_URLS", () => {
  test("addresses a page of a user's favorites by its post offset", () => {
    expect(RULE34_URLS.favoritesPage("9", 2)).toBe("https://rule34.xxx/index.php?page=favorites&s=view&id=9&pid=100");
  });

  test("addresses a search, encoding its query", () => {
    expect(RULE34_URLS.postList("apple banana")).toBe("https://rule34.xxx/index.php?page=post&s=list&tags=apple%20banana");
  });

  test("addresses a tag's wiki search, encoding its tag", () => {
    expect(RULE34_URLS.wiki("hatsune_miku_(cosplay)")).toBe("https://rule34.xxx/index.php?page=wiki&s=list&search=hatsune_miku_(cosplay)");
    expect(RULE34_URLS.wiki("a&b")).toBe("https://rule34.xxx/index.php?page=wiki&s=list&search=a%26b");
  });

  test("addresses a page of a search by its post offset", () => {
    expect(RULE34_URLS.postList("apple banana", 2)).toBe("https://rule34.xxx/index.php?page=post&s=list&tags=apple%20banana&pid=84");
  });

  test("addresses a search's first page without an offset", () => {
    expect(RULE34_URLS.postList("apple", 0)).toBe(RULE34_URLS.postList("apple"));
  });

  test("addresses a post", () => {
    expect(RULE34_URLS.post("42")).toBe("https://rule34.xxx/index.php?page=post&s=view&id=42");
  });

  test("addresses a user's profile", () => {
    expect(RULE34_URLS.profile("9")).toBe("https://rule34.xxx/index.php?page=account&s=profile&id=9");
  });

  test("addresses the logged-in user's account home", () => {
    expect(RULE34_URLS.accountHome()).toBe("https://rule34.xxx/index.php?page=account&s=home");
  });

  test("addresses the logged-in user's account options", () => {
    expect(RULE34_URLS.accountOptions()).toBe("https://rule34.xxx/index.php?page=account&s=options");
  });

  test("addresses the pool list and the forum", () => {
    expect([RULE34_URLS.poolList(), RULE34_URLS.forum()])
      .toEqual(["https://rule34.xxx/index.php?page=pool&s=list", "https://rule34.xxx/index.php?page=forum&s=list"]);
  });

  test("addresses adding, upvoting, and removing a favorite", () => {
    expect(RULE34_URLS.addFavorite("7")).toBe("https://rule34.xxx/public/addfav.php?id=7");
    expect(RULE34_URLS.postVote("7")).toBe("https://rule34.xxx/index.php?page=post&s=vote&type=up&id=7");
    expect(RULE34_URLS.removeFavorite("7")).toBe("https://rule34.xxx/index.php?page=favorites&s=delete&id=7");
  });

  test("addresses the tag autocomplete, encoding its query", () => {
    expect(RULE34_URLS.autocomplete("a b")).toBe("https://ac.rule34.xxx/public/autocomplete.php?q=a%20b");
  });

  test("escapes the autocomplete query as the site stores tag names", () => {
    expect(RULE34_URLS.autocomplete("don't")).toBe(`https://ac.rule34.xxx/public/autocomplete.php?q=${encodeURIComponent("don&#039;t")}`);
    expect(RULE34_URLS.autocomplete("<3&\"")).toBe(`https://ac.rule34.xxx/public/autocomplete.php?q=${encodeURIComponent("&lt;3&amp;&quot;")}`);
  });
});
