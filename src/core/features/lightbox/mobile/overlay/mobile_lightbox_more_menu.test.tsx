import { MobileLightboxMoreMenu, MobileLightboxMoreMenuClass } from "@/core/features/lightbox/mobile/overlay/mobile_lightbox_more_menu";
import { describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import MENU_CSS from "@/core/features/lightbox/mobile/overlay/mobile_lightbox_more_menu.css?inline";
import { expectClassesStyled } from "@/testing/css_utilities";

describe("MobileLightboxMoreMenu", () => {
  test("styles every class it sets", () => {
    expectClassesStyled(MobileLightboxMoreMenuClass, MENU_CSS);
  });

  test("runs the action of each row", () => {
    const actions = { download: vi.fn(), openOriginal: vi.fn(), openPostPage: vi.fn(), startSlideshow: vi.fn() };
    const { result: root } = render(document, () => (
      <MobileLightboxMoreMenu
        download={actions.download}
        openOriginal={actions.openOriginal}
        openPostPage={actions.openPostPage}
        startSlideshow={actions.startSlideshow}
      />
    ));
    const buttons = [...root.querySelectorAll("button")];

    expect(buttons.map(button => button.textContent)).toEqual(["Download", "Original", "Post Page", "Start Slideshow"]);
    buttons.forEach(button => button.click());
    expect(Object.values(actions).map(action => action.mock.calls.length)).toEqual([1, 1, 1, 1]);
  });
});
