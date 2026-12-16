import { MobilePostListApp, MobilePostListAppClass } from "@/core/app/post_list/mobile/mobile_post_list_app";
import { describe, expect, test } from "vitest";
import { h, render } from "@/core/ui/h/h";
import MOBILE_POST_LIST_APP_CSS from "@/core/app/post_list/mobile/mobile_post_list_app.css?inline";
import { expectClassesStyled } from "@/testing/css_utilities";

describe("MobilePostListApp", () => {
  test("styles every class it sets", () => {
    expectClassesStyled(MobilePostListAppClass, MOBILE_POST_LIST_APP_CSS);
  });

  test("holds its children", () => {
    const app = render(document, () => <MobilePostListApp><div>Screen</div></MobilePostListApp>).result;

    expect(app.textContent).toBe("Screen");
  });
});
