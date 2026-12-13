import { afterEach, describe, expect, onTestFinished, test, vi } from "vitest";
import { ColorScheme } from "@/core/boundary/environment/color_scheme";
import { Rule34Document } from "@/adapters/rule34/document/rule34_document";
import { ThemeColors } from "@/core/boundary/theme/theme_colors";
import { createThemeColors } from "@/testing/theme_colors";
import { createThemeDefinition } from "@/testing/theme_definition";

const globals = window as unknown as Record<string, unknown>;
const replaceState = vi.fn<History["replaceState"]>();

function visit(query: string, cookie = ""): void {
  vi.stubGlobal("location", { href: `https://rule34.xxx/index.php?${query}` });
  vi.stubGlobal("document", { cookie, querySelectorAll: () => [] });
}

function openSearch(): void {
  vi.stubGlobal("location", { href: "https://rule34.xxx/index.php?page=post&s=list&tags=apple&pid=42" });
  vi.stubGlobal("history", { replaceState });
}

function addHeader(): HTMLElement {
  const header = document.createElement("div");

  header.id = "header";
  document.body.append(header);
  return header;
}

function addStylesheet(href: string): HTMLLinkElement {
  const stylesheet = document.createElement("link");

  stylesheet.rel = "stylesheet";
  stylesheet.title = "default";
  stylesheet.setAttribute("href", href);
  document.head.append(stylesheet);
  return stylesheet;
}

function readHeaderColors(header: HTMLElement): { background: string; text: string } {
  const link = document.createElement("a");

  header.append(link);
  return { background: getComputedStyle(header).backgroundColor, text: getComputedStyle(link).color };
}

function readExpectedColors({ surface, accent }: ThemeColors): { background: string; text: string } {
  const probe = document.createElement("div");

  probe.style.backgroundColor = surface;
  probe.style.color = accent;
  return { background: probe.style.backgroundColor, text: probe.style.color };
}

function readSiteColor(element: HTMLElement, name: string): string {
  return getComputedStyle(element).getPropertyValue(name).trim();
}

function createPaginator(text: string): HTMLElement {
  const paginator = document.createElement("div");

  paginator.id = "paginator";
  paginator.textContent = text;
  return paginator;
}

function addPaginator(text: string): HTMLElement {
  const paginator = createPaginator(text);

  document.body.append(paginator);
  return paginator;
}

function addScript(src: string): HTMLScriptElement {
  const script = document.createElement("script");

  script.type = "text/plain";
  script.setAttribute("src", src);
  document.head.append(script);
  return script;
}

function createThumb(postId: string): string {
  const image = `<img src="https://example.com/${postId}.jpg" title="apple banana">`;
  return `<span class="thumb" id="s${postId}"><a id="p${postId}">${image}</a></span>`;
}

function addContent(...postIds: string[]): HTMLElement {
  const content = document.createElement("div");

  content.id = "content";
  content.innerHTML = postIds.map(createThumb).join("");
  document.body.append(content);
  return content;
}

function addPostList(...postIds: string[]): HTMLElement {
  const postList = document.createElement("div");

  postList.id = "post-list";
  postList.innerHTML = `<div class="sidebar"></div><div class="content">${postIds.map(createThumb).join("")}</div><div id="paginator"></div>`;
  document.body.append(postList);
  return postList;
}

function readPaginatorText(): string | null | undefined {
  return document.querySelector("#paginator")?.textContent;
}

function readAddressOffset(): string | null {
  return new URL(String(replaceState.mock.lastCall?.[2])).searchParams.get("pid");
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  replaceState.mockReset();
  document.head.replaceChildren();
  document.body.replaceChildren();
});

function createRule34Document(): Rule34Document {
  return new Rule34Document({ pageWindow: window });
}

describe("Rule34Document", () => {
  describe("readPageName", () => {
    test.each([
      ["page=favorites&s=view&id=1", "favorites"],
      ["page=post&s=list&tags=apple", "postList"],
      ["page=post&s=view&id=1", null]
    ])("names the page %s", (query, name) => {
      visit(query);

      expect(createRule34Document().readPageName()).toBe(name);
    });
  });

  describe("readFavoritesOwnerId", () => {
    test("reads the viewed favorites page id, empty when absent", () => {
      visit("page=favorites&id=123");
      expect(createRule34Document().readFavoritesOwnerId()).toBe("123");

      visit("page=favorites");
      expect(createRule34Document().readFavoritesOwnerId()).toBe("");
    });
  });

  describe("isFirstFavoritesPage", () => {
    test.each([
      ["page=favorites&id=1", true],
      ["page=favorites&id=1&pid=0", true],
      ["page=favorites&id=1&pid=50", false],
      ["page=post&s=list", false]
    ])("tells whether the browser opened the first favorites page (%s)", (query, first) => {
      visit(query);

      expect(createRule34Document().isFirstFavoritesPage()).toBe(first);
    });
  });

  describe("readSearchQuery", () => {
    test("reads the decoded search query, empty when absent", () => {
      visit("page=post&s=list&tags=apple+banana%3A");
      expect(createRule34Document().readSearchQuery()).toBe("apple banana:");

      visit("page=post&s=list");
      expect(createRule34Document().readSearchQuery()).toBe("");
    });
  });

  describe("readPostListPageIndex", () => {
    test.each([
      ["page=post&s=list&pid=84", 2],
      ["page=post&s=list", 0],
      ["page=post&s=list&pid=-42", 0],
      ["page=post&s=list&pid=abc", 0]
    ])("reads the opened page of a search, 0 when the offset is absent or invalid (%s)", (query, pageIndex) => {
      visit(query);

      expect(createRule34Document().readPostListPageIndex()).toBe(pageIndex);
    });
  });

  describe("readUserId", () => {
    function openPage(query: string, cookie = ""): void {
      vi.stubGlobal("location", { href: `https://rule34.xxx/index.php?${query}` });
      vi.spyOn(document, "cookie", "get").mockReturnValue(cookie);
    }

    function addMyFavoritesLink(userId: string): void {
      document.body.insertAdjacentHTML("beforeend", `<a href="index.php?page=favorites&amp;s=view&amp;id=${userId}" id="my-favorites">My Favorites</a>`);
    }

    function addRemoveButton(): void {
      const removeUrl = "index.php?page=favorites&amp;s=delete&amp;id=1";

      document.body.insertAdjacentHTML("beforeend", `<a href="#" onclick="document.location='${removeUrl}'; return false;"><b>Remove</b></a>`);
    }

    test("reads the post list's My Favorites link before the cookie", () => {
      openPage("page=post&s=list", "r34_uid=9.signature");
      addMyFavoritesLink("12345");

      expect(createRule34Document().readUserId()).toBe("12345");
    });

    test("reads the owner of the viewer's own favorites page before the cookie", () => {
      openPage("page=favorites&s=view&id=12345", "r34_uid=9.signature");
      addRemoveButton();

      expect(createRule34Document().readUserId()).toBe("12345");
    });

    test("reads the id from the site's signed r34_uid cookie on someone else's favorites page", () => {
      openPage("page=favorites&s=view&id=7", "theme=dark; r34_uid=12345.signature");

      expect(createRule34Document().readUserId()).toBe("12345");
    });

    test.each([
      ["no cookie", ""],
      ["a non-numeric cookie", "r34_uid=abc.signature"],
      ["the retired user_id cookie", "user_id=12345"]
    ])("reads nothing when logged out, with %s", (_case, cookie) => {
      openPage("page=favorites&s=view&id=7", cookie);

      expect(createRule34Document().readUserId()).toBe("");
    });
  });

  describe("hasRemoveButtons", () => {
    test("tells the viewer's own favorites page, which has remove buttons, from anyone else's", () => {
      const rule34Document = createRule34Document();
      const removeUrl = "index.php?page=favorites&amp;s=delete&amp;id=1&amp;return_pid=0";

      addContent("1");
      expect(rule34Document.hasRemoveButtons()).toBe(false);

      document.body.insertAdjacentHTML("beforeend", `<a href="#" onclick="document.location='${removeUrl}'; return false;"><b>Remove</b></a>`);
      expect(rule34Document.hasRemoveButtons()).toBe(true);
    });
  });

  describe("readColorScheme", () => {
    test("reads the color scheme from the site's theme cookie", () => {
      visit("page=favorites&id=1", "theme=dark");

      expect(createRule34Document().readColorScheme()).toBe("dark");
    });

    test("reads light without a dark theme cookie", () => {
      visit("page=favorites&id=1");

      expect(createRule34Document().readColorScheme()).toBe("light");
    });
  });

  describe("isAiFilterEnabled", () => {
    test.each([
      ["filter_ai=1", true],
      ["filter_ai=0", false],
      ["", false]
    ])("reads the site's AI filter cookie %j as %s", (cookie, expected) => {
      visit("page=post&s=list", cookie);

      expect(createRule34Document().isAiFilterEnabled()).toBe(expected);
    });
  });

  describe("readTagBlacklist", () => {
    test.each([
      ["", []],
      ["%20%20apple%09banana%0A%20", ["apple", "banana"]],
      ["apple*", ["apple*"]]
    ])("splits decoded blacklist %s into tags", (cookie, expected) => {
      visit("page=favorites&id=1", `tag_blacklist=${cookie}`);

      expect(createRule34Document().readTagBlacklist()).toEqual(expected);
    });

    test("reads the decoded tag blacklist from the site's cookie", () => {
      visit("page=favorites&id=1", "tag_blacklist=apple%2520banana");

      expect(createRule34Document().readTagBlacklist()).toEqual(["apple", "banana"]);
    });
  });

  describe("setColorScheme", () => {
    afterEach(() => {
      document.cookie = "theme=; max-age=0; path=/";
    });

    test.each<[ColorScheme, string]>([
      ["dark", "theme=dark"],
      ["light", "theme=light"]
    ])("remembers the color scheme in the site's cookie (%s)", (colorScheme, cookie) => {
      createRule34Document().setColorScheme(colorScheme);
      expect(document.cookie).toContain(cookie);
    });

    test.each<[string, ColorScheme, string]>([
      ["https://rule34.xxx//css/desktop.css?46", "dark", "https://rule34.xxx//css/desktop-dark.css?46"],
      ["https://rule34.xxx//css/desktop-dark.css?46", "light", "https://rule34.xxx//css/desktop.css?46"],
      ["https://rule34.xxx//css/mobile.css?46", "dark", "https://rule34.xxx//css/mobile-dark.css?46"]
    ])("swaps the site's stylesheet %s to %s", (href, colorScheme, swappedHref) => {
      const stylesheet = addStylesheet(href);

      createRule34Document().setColorScheme(colorScheme);
      expect(stylesheet.getAttribute("href")).toBe(swappedHref);
    });

    test("leaves a stylesheet already in the color scheme untouched, so it isn't reloaded", () => {
      const stylesheet = addStylesheet("https://rule34.xxx//css/desktop-dark.css?46");
      const observer = new MutationObserver(() => { });

      observer.observe(stylesheet, { attributes: true });
      createRule34Document().setColorScheme("dark");
      expect(observer.takeRecords()).toEqual([]);
      observer.disconnect();
    });

    test("recolors the site's header for the new color scheme", () => {
      const header = addHeader();
      const rule34Document = createRule34Document();

      const themeDefinition = createThemeDefinition();

      rule34Document.setTheme(themeDefinition);
      rule34Document.setColorScheme("dark");
      expect(readHeaderColors(header)).toEqual(readExpectedColors(themeDefinition.darkColors));
    });
  });

  describe("setTheme", () => {
    afterEach(() => {
      document.cookie = "theme=; max-age=0; path=/";
    });

    test("colors the site's header with the theme for the site's color scheme", () => {
      const header = addHeader();
      const themeDefinition = createThemeDefinition();

      document.cookie = "theme=dark; path=/";
      createRule34Document().setTheme(themeDefinition);
      expect(readHeaderColors(header)).toEqual(readExpectedColors(themeDefinition.darkColors));
    });

    test("colors the rest of the site through the site's color variables", () => {
      const sidebar = document.createElement("div");
      const themeDefinition = createThemeDefinition();
      const { text, accent } = themeDefinition.lightColors;

      document.body.append(sidebar);
      createRule34Document().setTheme(themeDefinition);
      expect([readSiteColor(sidebar, "--c-text"), readSiteColor(sidebar, "--c-link")]).toEqual([text, accent]);
    });

    test("replaces the previous theme instead of stacking another", () => {
      const header = addHeader();
      const rule34Document = createRule34Document();
      const replacingThemeDefinition = createThemeDefinition({ lightColors: createThemeColors({ surface: "#ffeeee", accent: "#cc0000" }) });

      rule34Document.setTheme(createThemeDefinition());
      rule34Document.setTheme(replacingThemeDefinition);
      expect(readHeaderColors(header)).toEqual(readExpectedColors(replacingThemeDefinition.lightColors));
      expect(document.head.querySelectorAll("style")).toHaveLength(1);
    });
  });

  describe("clearTheme", () => {
    test("gives the site back its own look", () => {
      const sidebar = document.createElement("div");
      const rule34Document = createRule34Document();

      document.body.append(sidebar);
      rule34Document.setTheme(createThemeDefinition());
      rule34Document.clearTheme();
      expect(readSiteColor(sidebar, "--c-text")).toBe("");
    });
  });

  describe("setChromeColor", () => {
    afterEach(() => {
      document.documentElement.style.background = "";
      document.body.style.background = "";
    });

    function readThemeColors(): string[] {
      return [...document.head.querySelectorAll<HTMLMetaElement>("meta[name=theme-color]")].map(meta => meta.content);
    }

    test("declares the browser's theme color and paints the page behind the app with it", () => {
      createRule34Document().setChromeColor("red");
      expect([readThemeColors(), document.documentElement.style.background, document.body.style.background]).toEqual([["red"], "red", "red"]);
    });

    test("replaces the theme color the page already declares", () => {
      const rule34Document = createRule34Document();

      rule34Document.setChromeColor("red");
      rule34Document.setChromeColor("blue");
      expect(readThemeColors()).toEqual(["blue"]);
    });
  });

  describe("setHeaderVisible", () => {
    test("hides the site's header, then shows it again", () => {
      const header = addHeader();
      const rule34Document = createRule34Document();

      rule34Document.setHeaderVisible(false);
      expect(header.style.display).toBe("none");
      rule34Document.setHeaderVisible(true);
      expect(header.style.display).toBe("");
    });

    test("does nothing when the page has no header", () => {
      expect(() => createRule34Document().setHeaderVisible(false)).not.toThrow();
    });
  });

  describe("setHeaderSticky", () => {
    test("pins the site's header to the top, then lets it scroll again", () => {
      const header = addHeader();
      const rule34Document = createRule34Document();

      rule34Document.setHeaderSticky(true);
      expect([header.style.position, header.style.top]).toEqual(["sticky", "0px"]);
      rule34Document.setHeaderSticky(false);
      expect([header.style.position, header.style.top]).toEqual(["", ""]);
    });

    test("does nothing when the page has no header", () => {
      expect(() => createRule34Document().setHeaderSticky(true)).not.toThrow();
    });
  });

  describe("setPaginatorVisible", () => {
    test("hides the paginator, then shows it again", () => {
      const paginator = addPaginator("1");
      const rule34Document = createRule34Document();

      rule34Document.setPaginatorVisible(false);
      expect(paginator.style.display).toBe("none");
      rule34Document.setPaginatorVisible(true);
      expect(paginator.style.display).toBe("");
    });

    test("skips a page without a paginator", () => {
      expect(() => createRule34Document().setPaginatorVisible(false)).not.toThrow();
    });
  });

  describe("setSidebarVisible", () => {
    test("hides the post list's sidebar, then shows it again", () => {
      const sidebar = addPostList().querySelector<HTMLElement>(".sidebar")!;
      const rule34Document = createRule34Document();

      rule34Document.setSidebarVisible(false);
      expect(sidebar.style.display).toBe("none");
      rule34Document.setSidebarVisible(true);
      expect(sidebar.style.display).toBe("");
    });

    test("skips a page without a sidebar", () => {
      expect(() => createRule34Document().setSidebarVisible(false)).not.toThrow();
    });
  });

  describe("addSidebarSwitch", () => {
    function addSidebarSwitches(): HTMLElement {
      const sidebarSwitches = document.createElement("ul");

      sidebarSwitches.id = "displayOptions";
      document.body.append(sidebarSwitches);
      return sidebarSwitches;
    }

    function findSwitch(label: string): HTMLInputElement | null {
      const labelElement = [...document.querySelectorAll("label")].find(element => element.textContent?.trim() === label);
      return labelElement?.querySelector<HTMLInputElement>("input[type=checkbox]") ?? null;
    }

    test.each([true, false])("adds a labelled switch to the sidebar, checked: %s", checked => {
      addSidebarSwitches();
      createRule34Document().addSidebarSwitch({ label: "Apple", checked, onToggle: () => { } });
      expect(findSwitch("Apple")?.checked).toBe(checked);
    });

    test("reports each flip of the switch", () => {
      const onToggle = vi.fn();

      addSidebarSwitches();
      createRule34Document().addSidebarSwitch({ label: "Apple", checked: false, onToggle });
      findSwitch("Apple")?.click();
      findSwitch("Apple")?.click();
      expect(onToggle.mock.calls).toEqual([[true], [false]]);
    });

    test("lines every sidebar switch up at the sidebar's edge, the site's own included", () => {
      const nativeLabel = document.createElement("label");

      addSidebarSwitches().append(nativeLabel);
      createRule34Document().addSidebarSwitch({ label: "Apple", checked: false, onToggle: () => { } });
      const { display, justifyContent } = getComputedStyle(nativeLabel);

      expect([display, justifyContent]).toEqual(["flex", "space-between"]);
    });

    test("skips a page without a sidebar", () => {
      createRule34Document().addSidebarSwitch({ label: "Apple", checked: false, onToggle: () => { } });
      expect(findSwitch("Apple")).toBeNull();
    });
  });

  describe("reflectPostListPage", () => {
    test("reflects a kept page on the paginator and address, then the opened page again", () => {
      const rule34Document = createRule34Document();

      openSearch();
      rule34Document.keepPaginator(0, addPaginator("landing"));
      rule34Document.keepPaginator(2, createPaginator("fetched"));
      rule34Document.reflectPostListPage(2);
      expect([readPaginatorText(), readAddressOffset()]).toEqual(["fetched", "84"]);
      rule34Document.reflectPostListPage(0);
      expect([readPaginatorText(), readAddressOffset()]).toEqual(["landing", "0"]);
    });

    test("keeps the paginator hidden when it swaps one in", () => {
      const rule34Document = createRule34Document();
      const fetched = createPaginator("fetched");

      openSearch();
      addPaginator("landing");
      rule34Document.setPaginatorVisible(false);
      rule34Document.keepPaginator(2, fetched);
      rule34Document.reflectPostListPage(2);
      expect(fetched.style.display).toBe("none");
    });

    test("still rewrites the address for a page whose paginator it never kept", () => {
      const rule34Document = createRule34Document();

      openSearch();
      addPaginator("landing");
      rule34Document.keepPaginator(3, null);
      rule34Document.reflectPostListPage(5);
      expect([readPaginatorText(), readAddressOffset()]).toEqual(["landing", "210"]);
    });

    test("leaves the page alone when it has no paginator", () => {
      const rule34Document = createRule34Document();

      openSearch();
      rule34Document.keepPaginator(2, createPaginator("fetched"));
      rule34Document.reflectPostListPage(2);
      expect(readPaginatorText()).toBeUndefined();
    });
  });

  describe("clearNativePage", () => {
    test("removes the page's favorites and strips their attributes", () => {
      const content = addContent("1", "2");

      createRule34Document().clearNativePage();
      expect(content.isConnected).toBe(false);
      expect(content.attributes).toHaveLength(0);
    });

    test("removes the margin below the site's header", () => {
      const header = addHeader();

      createRule34Document().clearNativePage();
      expect(header.style.marginBottom).toBe("0px");
    });

    test("does nothing to content when the page has none", () => {
      expect(() => createRule34Document().clearNativePage()).not.toThrow();
    });

    test("removes the site's player and autocomplete scripts, keeping the rest", () => {
      const player = addScript("https://example.com/fluidplayer.min.js");
      const autocomplete = addScript("https://example.com/awesomplete.js");
      const other = addScript("https://example.com/cherry.js");

      createRule34Document().clearNativePage();
      expect([player, autocomplete, other].map(script => script.isConnected)).toEqual([false, false, true]);
    });

    test("releases the globals those scripts left behind", () => {
      globals.fluidPlayer = {};
      globals.Awesomplete = {};

      createRule34Document().clearNativePage();
      expect(["fluidPlayer", "Awesomplete"].filter(name => name in globals)).toEqual([]);
    });

    test("logs a global it can't release and carries on", () => {
      const logged = vi.spyOn(console, "error").mockImplementation(() => { });

      Object.defineProperty(window, "dashjs", { value: {}, configurable: false });
      globals.captchaProvider = {};
      createRule34Document().clearNativePage();
      expect(logged).toHaveBeenCalledOnce();
      expect("captchaProvider" in globals).toBe(false);
    });
  });

  describe("claimPostListContent", () => {
    test("moves the gap under the header onto the post list, so hiding the header keeps it above both columns", () => {
      const header = addHeader();

      header.style.marginBottom = "14px";
      addPostList("1");
      const postList = createRule34Document().claimPostListContent()?.parentElement?.parentElement;

      expect([header.style.marginBottom, postList?.style.paddingTop]).toEqual(["0px", "14px"]);
    });

    test("replaces everything in the post list but the sidebar and paginator with an empty element", () => {
      const postList = addPostList("1", "2");
      const [sidebar, native, paginator] = [...postList.children];
      const claimed = createRule34Document().claimPostListContent();
      const content = claimed?.parentElement;

      expect([...postList.children]).toEqual([sidebar, content]);
      expect(content?.className).toBe("content");
      expect(content?.style.flexGrow).toBe("1");
      expect([...content?.children ?? []]).toEqual([claimed, paginator]);
      expect(claimed?.childElementCount).toBe(0);
      expect([native.isConnected, native.attributes.length]).toEqual([false, 0]);
    });

    test("keeps a paginator nested in the native content", () => {
      const postList = addPostList("1");
      const paginator = postList.querySelector("#paginator");

      postList.querySelector(".content")?.append(paginator as HTMLElement);
      const claimed = createRule34Document().claimPostListContent();

      expect(claimed?.nextElementSibling).toBe(paginator);
    });

    test("lays the page out at full viewport width so the scrollbar overlays it", () => {
      onTestFinished(() => {
        document.documentElement.style.width = "";
        document.body.style.overflowX = "";
      });
      addPostList("1");
      createRule34Document().claimPostListContent();
      expect(document.documentElement.style.width).toBe("100vw");
      expect(document.body.style.overflowX).toBe("clip");
    });

    test("claims nothing when the page has no post list", () => {
      expect(createRule34Document().claimPostListContent()).toBeNull();
    });
  });
});
