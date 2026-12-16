import { PostListApp, PostListAppClass } from "@/core/app/post_list/desktop/post_list_app";
import { describe, expect, test } from "vitest";
import { h, render } from "@/core/ui/h/h";
import POST_LIST_APP_CSS from "@/core/app/post_list/desktop/post_list_app.css?inline";
import { Signal } from "@/core/utils/reactive/signal";
import { expectClassesStyled } from "@/testing/css_utilities";

describe("PostListApp", () => {
  test("puts the feed edges around the grid, and the lightbox view above everything", () => {
    const feedStart = document.createElement("div");
    const grid = document.createElement("div");
    const feedEnd = document.createElement("div");
    const lightboxView = document.createElement("dialog");
    const container = document.createElement("div");
    const precedes = (element: Node, laterElement: Node): boolean => Boolean(element.compareDocumentPosition(laterElement) & Node.DOCUMENT_POSITION_FOLLOWING);

    container.append(...render(document, () => h(PostListApp, {
      feedStart, grid, feedEnd, lightboxView, overlay: document.createElement("div"), waiting: new Signal(false)
    })).result);
    expect([precedes(feedStart, grid), precedes(grid, feedEnd), container.lastElementChild === lightboxView]).toEqual([true, true, true]);
  });

  test("marks the grid as waiting while a page is awaited", () => {
    const grid = document.createElement("div");
    const waiting = new Signal(false);
    const { result: elements } = render(document, () => h(PostListApp, {
      feedStart: document.createElement("div"), grid, feedEnd: document.createElement("div"),
      lightboxView: document.createElement("dialog"), overlay: document.createElement("div"), waiting
    }));
    const gridElement = elements.find(element => element.contains(grid))!;
    const states = [gridElement.hasAttribute("data-waiting")];

    waiting.value = true;
    states.push(gridElement.hasAttribute("data-waiting"));
    expect(states).toEqual([false, true]);
  });

  test("styles every class it sets", () => {
    expectClassesStyled(PostListAppClass, POST_LIST_APP_CSS);
  });
});
