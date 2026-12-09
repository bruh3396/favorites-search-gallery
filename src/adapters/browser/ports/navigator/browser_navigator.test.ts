import { afterEach, describe, expect, test, vi } from "vitest";
import { BrowserNavigator } from "@/adapters/browser/ports/navigator/browser_navigator";

describe("BrowserNavigator", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test("opens a URL in a new tab", () => {
    const open = vi.fn();

    vi.stubGlobal("window", { open });
    new BrowserNavigator().open("https://file");
    expect(open).toHaveBeenCalledWith("https://file", "_blank");
  });

  test("loads a URL in the current tab", () => {
    const assign = vi.fn();

    vi.stubGlobal("window", { location: { assign } });
    new BrowserNavigator().navigate("https://search");
    expect(assign).toHaveBeenCalledWith("https://search");
  });
});
