import { PostListFeedEdge, PostListFeedEdgeClass, PostListFeedEdgeProps } from "@/core/app/post_list/desktop/feed/post_list_feed_edge";
import { describe, expect, test } from "vitest";
import { h, render } from "@/core/ui/h/h";
import POST_LIST_FEED_EDGE_CSS from "@/core/app/post_list/desktop/feed/post_list_feed_edge.css?inline";
import { Signal } from "@/core/utils/reactive/signal";
import { expectClassesStyled } from "@/testing/css_utilities";

interface Setup {
  element: HTMLElement;
  status: Signal<PostListFeedEdgeProps["status"]["value"]>;
}

function setup(initialStatus: PostListFeedEdgeProps["status"]["value"]): Setup {
  const status = new Signal(initialStatus);
  const { result: element } = render(document, () => <PostListFeedEdge status={status} />);
  return { element, status };
}

function readShown(element: HTMLElement): [boolean, boolean] {
  const end = element.querySelector("p")!;
  return [element.querySelector("[role=progressbar]") !== null, !end.hidden];
}

describe("PostListFeedEdge", () => {
  test("shows its prompt only while more posts load", () => {
    const status = new Signal<PostListFeedEdgeProps["status"]["value"]>("loading");
    const prompt = document.createElement("button");

    render(document, () => <PostListFeedEdge status={status} promptChild={prompt} />);
    const wasShownWhileLoading = prompt.closest("[hidden]") === null;

    status.value = "end";
    expect([wasShownWhileLoading, prompt.closest("[hidden]") === null]).toEqual([true, false]);
  });

  test("shows a progress bar while more posts load", () => {
    expect(readShown(setup("loading").element)).toEqual([true, false]);
  });

  test("says the results ended at the end", () => {
    const { element } = setup("end");

    expect([...readShown(element), element.querySelector("p")!.textContent]).toEqual([false, true, "End of results"]);
  });

  test("follows the status", () => {
    const { element, status } = setup("loading");

    status.value = "end";
    expect(readShown(element)).toEqual([false, true]);
  });

  test("styles every class it sets", () => {
    expectClassesStyled(PostListFeedEdgeClass, POST_LIST_FEED_EDGE_CSS);
  });
});
