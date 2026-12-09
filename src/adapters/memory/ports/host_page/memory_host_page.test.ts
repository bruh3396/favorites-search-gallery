import { describe, expect, test } from "vitest";
import { MemoryHostPage } from "@/adapters/memory/ports/host_page/memory_host_page";
import { createThemeDefinition } from "@/testing/theme_definition";

describe("MemoryHostPage", () => {
  test("reports no header unless told it has one", () => {
    expect(new MemoryHostPage().hasHeader).toBe(false);
    expect(new MemoryHostPage(true).hasHeader).toBe(true);
  });

  test("remembers whether its header is visible", () => {
    const hostPage = new MemoryHostPage(true);

    expect(hostPage.headerVisible).toBe(true);
    hostPage.setHeaderVisible(false);
    expect(hostPage.headerVisible).toBe(false);
  });

  test("ignores header visibility when it has no header", () => {
    const hostPage = new MemoryHostPage();

    hostPage.setHeaderVisible(false);
    expect(hostPage.headerVisible).toBe(true);
  });

  test("remembers whether its header is sticky", () => {
    const hostPage = new MemoryHostPage(true);

    expect(hostPage.headerSticky).toBe(false);
    hostPage.setHeaderSticky(true);
    expect(hostPage.headerSticky).toBe(true);
  });

  test("ignores header stickiness when it has no header", () => {
    const hostPage = new MemoryHostPage();

    hostPage.setHeaderSticky(true);
    expect(hostPage.headerSticky).toBe(false);
  });

  test("remembers its color scheme", () => {
    const hostPage = new MemoryHostPage();

    expect(hostPage.colorScheme).toBe("light");
    hostPage.setColorScheme("dark");
    expect(hostPage.colorScheme).toBe("dark");
  });

  test("remembers its theme", () => {
    const hostPage = new MemoryHostPage();

    const themeDefinition = createThemeDefinition();

    expect(hostPage.themeDefinition).toBeNull();
    hostPage.setTheme(themeDefinition);
    expect(hostPage.themeDefinition).toBe(themeDefinition);
  });

  test("forgets its theme once cleared", () => {
    const hostPage = new MemoryHostPage();

    hostPage.setTheme(createThemeDefinition());
    hostPage.clearTheme();
    expect(hostPage.themeDefinition).toBeNull();
  });

  test("remembers its chrome color", () => {
    const hostPage = new MemoryHostPage();

    expect(hostPage.chromeColor).toBeNull();
    hostPage.setChromeColor("#222922");
    expect(hostPage.chromeColor).toBe("#222922");
  });

  test("remembers the search page it last reflected", () => {
    const hostPage = new MemoryHostPage();

    expect(hostPage.searchPageIndex).toBeNull();
    hostPage.reflectSearchPage(2);
    expect(hostPage.searchPageIndex).toBe(2);
  });

  test("remembers whether its paginator is visible", () => {
    const hostPage = new MemoryHostPage();

    expect(hostPage.paginatorVisible).toBe(true);
    hostPage.setPaginatorVisible(false);
    expect(hostPage.paginatorVisible).toBe(false);
  });

  test("remembers whether its sidebar is visible", () => {
    const hostPage = new MemoryHostPage();

    expect(hostPage.sidebarVisible).toBe(true);
    hostPage.setSidebarVisible(false);
    expect(hostPage.sidebarVisible).toBe(false);
  });
});
