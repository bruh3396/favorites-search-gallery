import { MobilePostListDrawer, MobilePostListDrawerClass } from "@/core/app/post_list/mobile/drawer/mobile_post_list_drawer";
import { describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import MOBILE_POST_LIST_DRAWER_CSS from "@/core/app/post_list/mobile/drawer/mobile_post_list_drawer.css?inline";
import { expectClassesStyled } from "@/testing/css_utilities";

function renderDrawer(openSettings = vi.fn()): HTMLElement {
  return render(document, () => (
    <MobilePostListDrawer
      version="2.0.0"
      siteLinks={[{ label: "Favorites", icon: "heart", href: "#favorites" }, { label: "Forum", icon: "message", href: "#forum" }]}
      pages={[{ label: "Settings", icon: "settings", open: openSettings }]}
    />
  )).result;
}

describe("MobilePostListDrawer", () => {
  test("shows the version", () => {
    expect(renderDrawer().textContent).toContain("2.0.0");
  });

  test("links each site page in a new tab", () => {
    const links = [...renderDrawer().querySelectorAll("a")].map(link => [link.textContent, link.getAttribute("href"), link.getAttribute("target")]);

    expect(links).toEqual([["Favorites", "#favorites", "_blank"], ["Forum", "#forum", "_blank"]]);
  });

  test("opens a page from its row", () => {
    const openSettings = vi.fn();

    [...renderDrawer(openSettings).querySelectorAll("button")].find(button => button.textContent === "Settings")!.click();
    expect(openSettings).toHaveBeenCalledOnce();
  });

  test("styles every class it sets", () => {
    expectClassesStyled(MobilePostListDrawerClass, MOBILE_POST_LIST_DRAWER_CSS);
  });
});
