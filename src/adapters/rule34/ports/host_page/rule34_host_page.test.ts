import { describe, expect, test, vi } from "vitest";
import { AppMode } from "@/core/boundary/environment/app_mode";
import { ColorScheme } from "@/core/boundary/environment/color_scheme";
import { Rule34HostPage } from "@/adapters/rule34/ports/host_page/rule34_host_page";
import { ThemeDefinition } from "@/core/boundary/theme/theme_definition";
import { createThemeDefinition } from "@/testing/theme_definition";

interface Rule34Document {
  clearNativePage: ReturnType<typeof vi.fn<() => void>>;
  claimPostListContent: ReturnType<typeof vi.fn<() => HTMLElement | null>>;
  setHeaderVisible: ReturnType<typeof vi.fn<(visible: boolean) => void>>;
  setHeaderSticky: ReturnType<typeof vi.fn<(sticky: boolean) => void>>;
  setColorScheme: ReturnType<typeof vi.fn<(colorScheme: ColorScheme) => void>>;
  setTheme: ReturnType<typeof vi.fn<(themeDefinition: ThemeDefinition) => void>>;
  clearTheme: ReturnType<typeof vi.fn<() => void>>;
  setChromeColor: ReturnType<typeof vi.fn<(color: string) => void>>;
  reflectPostListPage: ReturnType<typeof vi.fn<(pageIndex: number) => void>>;
  setPaginatorVisible: ReturnType<typeof vi.fn<(visible: boolean) => void>>;
  setSidebarVisible: ReturnType<typeof vi.fn<(visible: boolean) => void>>;
}

const CONTENT = {} as HTMLElement;
const POST_LIST_CONTENT = {} as HTMLElement;

function createRule34Document(postListContent: HTMLElement | null = POST_LIST_CONTENT): Rule34Document {
  return {
    clearNativePage: vi.fn<() => void>(),
    claimPostListContent: vi.fn<() => HTMLElement | null>(() => postListContent),
    setHeaderVisible: vi.fn<(visible: boolean) => void>(),
    setHeaderSticky: vi.fn<(sticky: boolean) => void>(),
    setColorScheme: vi.fn<(colorScheme: ColorScheme) => void>(),
    setTheme: vi.fn<(themeDefinition: ThemeDefinition) => void>(),
    clearTheme: vi.fn<() => void>(),
    setChromeColor: vi.fn<(color: string) => void>(),
    reflectPostListPage: vi.fn<(pageIndex: number) => void>(),
    setPaginatorVisible: vi.fn<(visible: boolean) => void>(),
    setSidebarVisible: vi.fn<(visible: boolean) => void>()
  };
}

function claimBodyContent(): HTMLElement {
  return CONTENT;
}

function clearsNativePage(appMode: AppMode): boolean {
  const rule34Document = createRule34Document();

  new Rule34HostPage({ appMode }, { rule34Document, claimBodyContent }).claimContent();
  return rule34Document.clearNativePage.mock.calls.length > 0;
}

describe("Rule34HostPage", () => {
  test("clears the favorites page", () => {
    expect(clearsNativePage("favorites")).toBe(true);
  });

  test("leaves the post list page alone", () => {
    expect(clearsNativePage("postList")).toBe(false);
  });

  test("gives the app its own element in the body on the favorites page", () => {
    const hostPage = new Rule34HostPage({ appMode: "favorites" }, { rule34Document: createRule34Document(), claimBodyContent });

    expect(hostPage.claimContent()).toBe(CONTENT);
  });

  test("gives the app the post list's content element", () => {
    const hostPage = new Rule34HostPage({ appMode: "postList" }, { rule34Document: createRule34Document(), claimBodyContent });

    expect(hostPage.claimContent()).toBe(POST_LIST_CONTENT);
  });

  test("falls back to its own element in the body when the post list has none", () => {
    const hostPage = new Rule34HostPage({ appMode: "postList" }, { rule34Document: createRule34Document(null), claimBodyContent });

    expect(hostPage.claimContent()).toBe(CONTENT);
  });

  test("shows and hides the site's header", () => {
    const rule34Document = createRule34Document();
    const hostPage = new Rule34HostPage({ appMode: "favorites" }, { rule34Document, claimBodyContent });

    expect(hostPage.hasHeader).toBe(true);
    hostPage.setHeaderVisible(false);
    hostPage.setHeaderVisible(true);
    expect(rule34Document.setHeaderVisible.mock.calls).toEqual([[false], [true]]);
  });

  test("pins and unpins the site's header", () => {
    const rule34Document = createRule34Document();
    const hostPage = new Rule34HostPage({ appMode: "postList" }, { rule34Document, claimBodyContent });

    hostPage.setHeaderSticky(true);
    hostPage.setHeaderSticky(false);
    expect(rule34Document.setHeaderSticky.mock.calls).toEqual([[true], [false]]);
  });

  test("sets the site's color scheme", () => {
    const rule34Document = createRule34Document();

    new Rule34HostPage({ appMode: "favorites" }, { rule34Document, claimBodyContent }).setColorScheme("dark");
    expect(rule34Document.setColorScheme.mock.calls).toEqual([["dark"]]);
  });

  test("themes the site", () => {
    const rule34Document = createRule34Document();
    const themeDefinition = createThemeDefinition();

    new Rule34HostPage({ appMode: "favorites" }, { rule34Document, claimBodyContent }).setTheme(themeDefinition);
    expect(rule34Document.setTheme.mock.calls).toEqual([[themeDefinition]]);
  });

  test("clears the site's theme", () => {
    const rule34Document = createRule34Document();

    new Rule34HostPage({ appMode: "favorites" }, { rule34Document, claimBodyContent }).clearTheme();
    expect(rule34Document.clearTheme).toHaveBeenCalledOnce();
  });

  test("colors the browser's bars and the page behind the app", () => {
    const rule34Document = createRule34Document();

    new Rule34HostPage({ appMode: "favorites" }, { rule34Document, claimBodyContent }).setChromeColor("#222922");
    expect(rule34Document.setChromeColor.mock.calls).toEqual([["#222922"]]);
  });

  test("reflects the search page on the site's paginator and address", () => {
    const rule34Document = createRule34Document();

    new Rule34HostPage({ appMode: "postList" }, { rule34Document, claimBodyContent }).reflectSearchPage(3);
    expect(rule34Document.reflectPostListPage.mock.calls).toEqual([[3]]);
  });

  test("shows and hides the site's paginator", () => {
    const rule34Document = createRule34Document();
    const hostPage = new Rule34HostPage({ appMode: "postList" }, { rule34Document, claimBodyContent });

    hostPage.setPaginatorVisible(false);
    hostPage.setPaginatorVisible(true);
    expect(rule34Document.setPaginatorVisible.mock.calls).toEqual([[false], [true]]);
  });

  test("shows and hides the site's sidebar", () => {
    const rule34Document = createRule34Document();
    const hostPage = new Rule34HostPage({ appMode: "postList" }, { rule34Document, claimBodyContent });

    hostPage.setSidebarVisible(false);
    hostPage.setSidebarVisible(true);
    expect(rule34Document.setSidebarVisible.mock.calls).toEqual([[false], [true]]);
  });
});
