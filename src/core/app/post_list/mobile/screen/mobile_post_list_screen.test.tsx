import { MobilePostListScreen, MobilePostListScreenClass } from "@/core/app/post_list/mobile/screen/mobile_post_list_screen";
import { describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import MOBILE_POST_LIST_SCREEN_CSS from "@/core/app/post_list/mobile/screen/mobile_post_list_screen.css?inline";
import { expectClassesStyled } from "@/testing/css_utilities";

interface Setup {
  screen: HTMLElement;
  openDrawer: () => void;
  openSettings: () => void;
}

function setup(): Setup {
  const openDrawer = vi.fn();
  const openSettings = vi.fn();
  const { result: screen } = render(document, () => (
    <MobilePostListScreen
      results={<p>Results</p>}
      topEndChild={<p>Status</p>}
      bottomChild={<p>Search</p>}
      openDrawer={openDrawer}
      openSettings={openSettings}
    />
  ));
  return { screen, openDrawer, openSettings };
}

describe("MobilePostListScreen", () => {
  test("shows the results, the status and the search bar", () => {
    expect([...setup().screen.querySelectorAll("p")].map(paragraph => paragraph.textContent)).toEqual(["Results", "Status", "Search"]);
  });

  test.each([["Menu", "openDrawer"], ["Settings", "openSettings"]] as const)("opens %s from its button", (label, open) => {
    const { screen, openDrawer, openSettings } = setup();

    screen.querySelector<HTMLElement>(`button[aria-label='${label}']`)!.click();
    expect({ openDrawer, openSettings }[open]).toHaveBeenCalledOnce();
  });

  test("styles every class it sets", () => {
    expectClassesStyled(MobilePostListScreenClass, MOBILE_POST_LIST_SCREEN_CSS);
  });
});
