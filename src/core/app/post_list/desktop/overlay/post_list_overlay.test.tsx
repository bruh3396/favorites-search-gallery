import { PostListOverlay, PostListOverlayClass } from "@/core/app/post_list/desktop/overlay/post_list_overlay";
import { afterEach, describe, expect, test } from "vitest";
import { h, render } from "@/core/ui/h/h";
import POST_LIST_OVERLAY_CSS from "@/core/app/post_list/desktop/overlay/post_list_overlay.css?inline";
import { expectClassesStyled } from "@/testing/css_utilities";

afterEach(() => {
  document.body.replaceChildren();
});

describe("PostListOverlay", () => {
  test("places the status, the dock and the pager bar", () => {
    const status = document.createElement("output");
    const dock = document.createElement("search");
    const pagerBar = document.createElement("nav");
    const { result: element } = render(document, () => (
      <PostListOverlay statusChild={status} dockChild={dock} pagerBarChild={pagerBar} />
    ));

    expect([status, dock, pagerBar].map(child => element.contains(child))).toEqual([true, true, true]);
  });

  test("styles every class it sets", () => {
    expectClassesStyled(PostListOverlayClass, POST_LIST_OVERLAY_CSS);
  });
});
