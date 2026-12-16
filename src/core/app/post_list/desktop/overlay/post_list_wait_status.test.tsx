import { PostListWaitStatus, PostListWaitStatusClass, PostListWaitStatusProps } from "@/core/app/post_list/desktop/overlay/post_list_wait_status";
import { afterEach, describe, expect, test } from "vitest";
import { h, render } from "@/core/ui/h/h";
import POST_LIST_WAIT_STATUS_CSS from "@/core/app/post_list/desktop/overlay/post_list_wait_status.css?inline";
import { Signal } from "@/core/utils/reactive/signal";
import { expectClassesStyled } from "@/testing/css_utilities";

interface Setup {
  element: HTMLElement;
  link: HTMLAnchorElement;
  status: Signal<PostListWaitStatusProps["status"]["value"]>;
  pageNumber: Signal<number>;
  pageUrl: Signal<string>;
  dispose: () => void;
}

function setup({ status = "loading" as PostListWaitStatusProps["status"]["value"] } = {}): Setup {
  const options = { status: new Signal(status), pageNumber: new Signal(3), pageUrl: new Signal("https://example.com/?pid=84") };
  const { result: element, dispose } = render(document, () => <PostListWaitStatus {...options} />);

  document.body.append(element);
  return { ...options, element, link: element.querySelector("a")!, dispose };
}

function readAnnouncement(element: HTMLElement): string {
  return element.querySelector("[role=status]")!.textContent!;
}

afterEach(() => {
  document.body.replaceChildren();
});

describe("PostListWaitStatus", () => {
  test("announces loading without a link", () => {
    const { element, link } = setup();

    expect([element.hidden, readAnnouncement(element), link.hidden]).toEqual([false, "Loading…", true]);
  });

  test("announces retrying with a link that opens the page", () => {
    const { element, link } = setup({ status: "retrying" });

    expect([readAnnouncement(element), link.hidden, link.textContent, link.href]).toEqual(["Retrying…", false, "Page 3", "https://example.com/?pid=84"]);
  });

  test("hides itself while nobody waits", () => {
    const { element, status } = setup({ status: null });
    const wasHidden = element.hidden;

    status.value = "loading";
    expect([wasHidden, element.hidden]).toEqual([true, false]);
  });

  test("follows the status, the page number and the page's address", () => {
    const { element, link, status, pageNumber, pageUrl } = setup();

    status.value = "retrying";
    pageNumber.value = 7;
    pageUrl.value = "https://example.com/?pid=252";
    expect([readAnnouncement(element), link.textContent, link.href]).toEqual(["Retrying…", "Page 7", "https://example.com/?pid=252"]);
  });

  test("sets its status, for styling", () => {
    const { element, status } = setup();
    const loadingStatus = element.dataset.status;

    status.value = "retrying";
    const retryingStatus = element.dataset.status;

    status.value = null;
    expect([loadingStatus, retryingStatus, element.dataset.status]).toEqual(["loading", "retrying", undefined]);
  });

  test("stops following once disposed", () => {
    const { element, status, dispose } = setup();

    dispose();
    status.value = "retrying";
    expect(readAnnouncement(element)).toBe("Loading…");
  });

  test("styles every class it sets", () => {
    expectClassesStyled(PostListWaitStatusClass, POST_LIST_WAIT_STATUS_CSS);
  });
});
