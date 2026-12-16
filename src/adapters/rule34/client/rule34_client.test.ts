import { Mock, afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { Media } from "@/core/domain/media/media";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { RULE34_PAGE_SIZE } from "@/adapters/rule34/client/rule34_page_size";
import { RULE34_URLS } from "@/adapters/rule34/client/rule34_urls";
import { Rule34Client } from "@/adapters/rule34/client/rule34_client";
import { Rule34Error } from "@/adapters/rule34/client/rule34_error";
import { advanceAndSettle } from "@/testing/microtask_utilities";

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

type KeepPaginator = (pageIndex: number, paginator: HTMLElement | null) => void;

interface Setup {
  rule34Client: Rule34Client;
  fetch: Mock<Fetch>;
  keepPaginator: Mock<KeepPaginator>;
  scheduler: MemoryScheduler;
}

interface DocumentOptions {
  isFirstFavoritesPage?: boolean;
}

const POST_PAGE = `
  <img id="image" src="https://us.rule34.xxx//images/1234/a1b2c3.png">
  <div id="stats"><ul>
    <li>Id: 42</li>
    <li>Size: 1920x1080</li>
    <li>Rating: Explicit</li>
    <li>Score: 7</li>
  </ul></div>
  <ul>
    <li class="tag-type-character tag"><a>?</a><a>alice</a></li>
    <li class="tag-type-artist tag"><a>?</a><a>bob</a></li>
  </ul>
`;

const PROFILE_PAGE = "<a href=\"https://rule34.xxx/index.php?page=favorites&s=view&id=9\">1234</a>";

const ACCOUNT_HOME_PAGE = "<div id=\"user-index\"><h4><a href=\"index.php?page=account&amp;s=profile&amp;id=9\">» My Profile</a></h4></div>";

function createAccountOptionsPage(apiKey: string): string {
  return `
    <form method="post">
      <textarea name="tags">apple</textarea>
      <textarea>&amp;api_key=${apiKey}&amp;user_id=9</textarea>
      <input type="checkbox" name="generate_api_key">
      <input type="hidden" name="csrf" value="token123">
      <input type="submit" name="submit" value="Save">
    </form>
  `;
}

function createThumb(postId: string): string {
  return `<span class="thumb" id="s${postId}"><a id="p${postId}"><img src="https://example.com/thumbnail_${postId}.jpg" title="apple"></a></span>`;
}

function setup(
  respond: Fetch = (): Promise<Response> => Promise.resolve(new Response(POST_PAGE)),
  { isFirstFavoritesPage = false }: DocumentOptions = {}
): Setup {
  const fetch = vi.fn<Fetch>(respond);
  const keepPaginator = vi.fn<KeepPaginator>();
  const mintMedia = ({ url }: { url: string }): Media => ({ kind: "image", locator: url });
  const rule34Document = { isFirstFavoritesPage: (): boolean => isFirstFavoritesPage, keepPaginator };
  const scheduler = new MemoryScheduler();
  const dependencies = { fetch, scheduler, mintMedia, rule34Document };
  return { rule34Client: new Rule34Client(dependencies), fetch, keepPaginator, scheduler };
}

describe("Rule34Client", () => {
  beforeEach(() => {
    document.body.innerHTML = `${createThumb("1")}<div id="paginator">landing</div>`;
  });

  afterEach(() => {
    document.body.replaceChildren();
  });

  describe("fetchPostPage", () => {
    test("reads a post and its tag categories from the post's page", async() => {
      const { rule34Client, fetch } = setup();
      const { post, tagCategories } = await rule34Client.fetchPostPage("42");

      expect(fetch).toHaveBeenCalledWith(RULE34_URLS.post("42"), {});
      expect(post).toMatchObject({ id: "42", width: 1_920, height: 1_080, status: "deleted" });
      expect(tagCategories).toEqual(new Map([["alice", "character"], ["bob", "artist"]]));
    });

    test("names a page the host refuses", async() => {
      const { rule34Client } = setup(() => Promise.resolve(new Response(null, { status: 503 })));

      await expect(rule34Client.fetchPostPage("42")).rejects.toMatchObject({ reason: "http", status: 503 });
    });

    test("names a page it can't read", async() => {
      const { rule34Client } = setup(() => Promise.resolve(new Response("<html></html>")));

      await expect(rule34Client.fetchPostPage("42")).rejects.toThrow(Rule34Error);
    });
  });

  describe("postUrl", () => {
    test("links a post", () => {
      expect(setup().rule34Client.postUrl("42")).toBe(RULE34_URLS.post("42"));
    });
  });

  describe("postListUrl", () => {
    test("links the site's search for a query", () => {
      expect(setup().rule34Client.postListUrl("apple")).toBe(RULE34_URLS.postList("apple"));
    });

    test("links one page of the site's search for a query", () => {
      expect(setup().rule34Client.postListUrl("apple", 3)).toBe(RULE34_URLS.postList("apple", 3));
    });
  });

  describe("wikiUrl", () => {
    test("links the site's wiki search for a tag", () => {
      expect(setup().rule34Client.wikiUrl("apple")).toBe(RULE34_URLS.wiki("apple"));
    });
  });

  describe("accountOptionsUrl", () => {
    test("links the logged-in user's account options", () => {
      expect(setup().rule34Client.accountOptionsUrl()).toBe(RULE34_URLS.accountOptions());
    });
  });

  describe("accountUrl", () => {
    test("links the logged-in user's account home", () => {
      expect(setup().rule34Client.accountUrl()).toBe(RULE34_URLS.accountHome());
    });
  });

  describe("poolListUrl", () => {
    test("links the site's pool list", () => {
      expect(setup().rule34Client.poolListUrl()).toBe(RULE34_URLS.poolList());
    });
  });

  describe("forumUrl", () => {
    test("links the site's forum", () => {
      expect(setup().rule34Client.forumUrl()).toBe(RULE34_URLS.forum());
    });
  });

  describe("favoritesUrl", () => {
    test("links the user's first favorites page", () => {
      expect(setup().rule34Client.favoritesUrl("9")).toBe(RULE34_URLS.favoritesPage("9", 0));
    });
  });

  describe("fetchFavoritesPage", () => {
    test("fetches a page of an owner's favorites and reads its posts", async() => {
      const { rule34Client, fetch } = setup(() => Promise.resolve(new Response(createThumb("7"))));

      expect((await rule34Client.fetchFavoritesPage("9", 2)).map(post => post.id)).toEqual(["7"]);
      expect(fetch).toHaveBeenCalledWith(RULE34_URLS.favoritesPage("9", 2), {});
    });
  });

  describe("fetchFavoriteCount", () => {
    test("reads the favorite count from the owner's profile page", async() => {
      const { rule34Client, fetch } = setup(() => Promise.resolve(new Response(PROFILE_PAGE)));

      expect(await rule34Client.fetchFavoriteCount("9")).toBe(1_234);
      expect(fetch).toHaveBeenCalledWith(RULE34_URLS.profile("9"), {});
    });
  });

  describe("fetchApiCredentials", () => {
    test("reads an existing key without generating one", async() => {
      const { rule34Client, fetch } = setup(() => Promise.resolve(new Response(createAccountOptionsPage("abc123"))));

      expect(await rule34Client.fetchApiCredentials()).toBe("&api_key=abc123&user_id=9");
      expect(fetch).toHaveBeenCalledExactlyOnceWith(RULE34_URLS.accountOptions(), {});
    });

    test("generates a key when there is none, posting the settings back, and reads it from the reply", async() => {
      const { rule34Client, fetch } = setup();

      fetch
        .mockResolvedValueOnce(new Response(createAccountOptionsPage("")))
        .mockResolvedValueOnce(new Response(createAccountOptionsPage("def456")));
      expect(await rule34Client.fetchApiCredentials()).toBe("&api_key=def456&user_id=9");
      const [url, init] = fetch.mock.calls[1];
      const expectedBody = "tags=apple&csrf=token123&submit=Save&generate_api_key=on";

      expect([url, init?.method, String(init?.body)]).toEqual([RULE34_URLS.accountOptions(), "POST", expectedBody]);
    });

    test("finds nothing when logged out", async() => {
      const { rule34Client, fetch } = setup(() => Promise.resolve(new Response("<form></form>")));

      expect(await rule34Client.fetchApiCredentials()).toBeUndefined();
      expect(fetch).toHaveBeenCalledOnce();
    });
  });

  describe("fetchUserId", () => {
    test("reads the logged-in user from the account home page", async() => {
      const { rule34Client, fetch } = setup(() => Promise.resolve(new Response(ACCOUNT_HOME_PAGE)));

      expect(await rule34Client.fetchUserId()).toBe("9");
      expect(fetch).toHaveBeenCalledWith(RULE34_URLS.accountHome(), {});
    });

    test("retries a refused page a second apart and reads the user once it goes through", async() => {
      const { rule34Client, fetch, scheduler } = setup();

      fetch
        .mockResolvedValueOnce(new Response(null, { status: 429 }))
        .mockResolvedValueOnce(new Response(ACCOUNT_HOME_PAGE));
      const fetched = rule34Client.fetchUserId();

      await advanceAndSettle(scheduler, 999);
      expect(fetch).toHaveBeenCalledOnce();
      await advanceAndSettle(scheduler, 1);
      expect(await fetched).toBe("9");
      expect(fetch).toHaveBeenCalledTimes(2);
    });

    test("gives up after four refused attempts", async() => {
      const { rule34Client, fetch, scheduler } = setup(() => Promise.resolve(new Response(null, { status: 403 })));
      const fetched = rule34Client.fetchUserId();

      fetched.catch(() => { });
      await advanceAndSettle(scheduler, 3_000);
      await expect(fetched).rejects.toMatchObject({ reason: "http", status: 403 });
      expect(fetch).toHaveBeenCalledTimes(4);
    });

    test("gives up at once on a page that won't come back", async() => {
      const { rule34Client, fetch } = setup(() => Promise.resolve(new Response(null, { status: 404 })));

      await expect(rule34Client.fetchUserId()).rejects.toMatchObject({ reason: "http", status: 404 });
      expect(fetch).toHaveBeenCalledOnce();
    });
  });

  describe("prioritizeFavorites", () => {
    test("holds post page fetches while favorites are fetched, whether they succeed or fail", async() => {
      const { rule34Client, fetch } = setup();
      let finishFirst = (): void => { };
      let failSecond: (error: Error) => void = () => { };
      const first = rule34Client.prioritizeFavorites(() => new Promise<void>(resolve => {
        finishFirst = resolve;
      }));
      const second = rule34Client.prioritizeFavorites(() => new Promise<void>((_resolve, reject) => {
        failSecond = reject;
      }));
      const fetched = rule34Client.fetchPostPage("42");

      second.catch(() => { });
      finishFirst();
      await first;
      expect(fetch).not.toHaveBeenCalled();

      failSecond(new Error("boom"));
      await fetched;
      expect(fetch).toHaveBeenCalledOnce();
    });

    test("hands back what the favorites fetch returns", async() => {
      const { rule34Client } = setup();

      expect(await rule34Client.prioritizeFavorites(() => Promise.resolve(7))).toBe(7);
    });
  });

  describe("fetchPostListPage", () => {
    test("fetches a page of a search and reads its posts", async() => {
      const { rule34Client, fetch } = setup(() => Promise.resolve(new Response(createThumb("7"))));

      expect((await rule34Client.fetchPostListPage("apple", 2)).posts.map(post => post.id)).toEqual(["7"]);
      expect(fetch).toHaveBeenCalledWith("https://rule34.xxx/index.php?page=post&s=list&tags=apple&pid=84", {});
    });

    test("reads a short page as the last", async() => {
      const { rule34Client } = setup(() => Promise.resolve(new Response(createThumb("7"))));

      expect((await rule34Client.fetchPostListPage("apple", 2)).isLast).toBe(true);
    });

    test("reads a full page as not the last", async() => {
      const fullPage = Array.from({ length: RULE34_PAGE_SIZE.postList }, (_, index) => createThumb(String(index + 1))).join("");
      const { rule34Client } = setup(() => Promise.resolve(new Response(fullPage)));

      expect((await rule34Client.fetchPostListPage("apple", 2)).isLast).toBe(false);
    });

    test("hands the fetched page's paginator to the document", async() => {
      const { rule34Client, keepPaginator } = setup(() => Promise.resolve(new Response(`${createThumb("7")}<div id="paginator">fetched</div>`)));

      await rule34Client.fetchPostListPage("apple", 2);
      expect(keepPaginator).toHaveBeenCalledWith(2, expect.objectContaining({ textContent: "fetched" }));
    });
  });

  describe("readPostListPage", () => {
    test("reads the posts on the page the browser opened", () => {
      expect(setup().rule34Client.readPostListPage(0)).toEqual({ posts: [expect.objectContaining({ id: "1" })], isLast: true });
    });

    test("hands the opened page's paginator to the document", () => {
      const { rule34Client, keepPaginator } = setup();

      rule34Client.readPostListPage(0);
      expect(keepPaginator).toHaveBeenCalledWith(0, expect.objectContaining({ textContent: "landing" }));
    });
  });

  describe("readFirstFavoritesPage", () => {
    test("reads the favorites on the page the browser opened", () => {
      const { rule34Client } = setup(undefined, { isFirstFavoritesPage: true });

      expect(rule34Client.readFirstFavoritesPage()?.map(post => post.id)).toEqual(["1"]);
    });

    test("reads nothing past the first favorites page", () => {
      expect(setup().rule34Client.readFirstFavoritesPage()).toBeNull();
    });

    test("reads nothing once the page holds no favorites", () => {
      const { rule34Client } = setup(undefined, { isFirstFavoritesPage: true });

      document.body.replaceChildren();
      expect(rule34Client.readFirstFavoritesPage()).toBeNull();
    });
  });
});
