import { FavoriteLightboxId, FavoriteLightboxIdClass } from "@/core/app/favorites/lightbox/favorite_lightbox_id";
import { Mock, describe, expect, onTestFinished, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import FAVORITE_LIGHTBOX_ID_CSS from "@/core/app/favorites/lightbox/favorite_lightbox_id.css?inline";
import { MemoryClipboard } from "@/adapters/memory/ports/clipboard/memory_clipboard";
import { Signal } from "@/core/utils/reactive/signal";
import { expectClassesStyled } from "@/testing/css_utilities";
import { flushMicrotasks } from "@/testing/microtask_utilities";

interface Setup {
  postId: Signal<string | undefined>;
  clipboard: MemoryClipboard;
  onCopy: Mock<(postId: string) => void>;
  findInAll: Mock<() => void>;
  button: HTMLButtonElement;
  readMenu: () => string[] | undefined;
  chooseItem: (label: string) => void;
}

function setup(shownPostId: string | undefined): Setup {
  const postId = new Signal<string | undefined>(shownPostId);
  const clipboard = new MemoryClipboard();
  const onCopy = vi.fn<(postId: string) => void>();
  const findInAll = vi.fn<() => void>();
  const { result: heading, dispose } = render(document, () => (
    <FavoriteLightboxId postId={postId} clipboard={clipboard} onCopy={onCopy} findInAll={findInAll} />
  ) as HTMLElement);

  document.body.append(heading);
  onTestFinished(() => {
    dispose();
    heading.remove();
  });
  const readMenu = (): string[] | undefined => {
    const menu = heading.querySelector("[role=menu]");
    return menu === null ? undefined : [...menu.querySelectorAll("[role^=menuitem]")].map(item => item.textContent ?? "");
  };
  const chooseItem = (label: string): void => {
    [...heading.querySelectorAll<HTMLElement>("[role^=menuitem]")].find(item => item.textContent === label)!.click();
  };
  return { postId, clipboard, onCopy, findInAll, button: heading.querySelector("button")!, readMenu, chooseItem };
}

describe("FavoriteLightboxId", () => {
  test("styles every class it sets", () => {
    expectClassesStyled(FavoriteLightboxIdClass, FAVORITE_LIGHTBOX_ID_CSS);
  });

  test("shows the id and follows it", () => {
    const { postId, button } = setup("12");

    expect(button.textContent).toBe("12");
    postId.value = "34";
    expect(button.textContent).toBe("34");
  });

  test("opens a menu on click", () => {
    const { button, readMenu } = setup("12");

    button.click();
    expect(readMenu()).toEqual(["Copy", "Find in All"]);
  });

  test("copies the id and reports it once copied", async() => {
    const { clipboard, onCopy, button, chooseItem } = setup("12");

    button.click();
    chooseItem("Copy");
    expect(onCopy).not.toHaveBeenCalled();
    await flushMicrotasks();
    expect(clipboard.text).toBe("12");
    expect(onCopy).toHaveBeenCalledExactlyOnceWith("12");
  });

  test("reports nothing when the copy fails", async() => {
    const { clipboard, onCopy, button, chooseItem } = setup("12");

    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.spyOn(clipboard, "write").mockRejectedValueOnce(new Error("denied"));
    button.click();
    chooseItem("Copy");
    await flushMicrotasks();
    expect(onCopy).not.toHaveBeenCalled();
  });

  test("asks to find it in all favorites", () => {
    const { findInAll, button, chooseItem } = setup("12");

    button.click();
    chooseItem("Find in All");
    expect(findInAll).toHaveBeenCalledOnce();
  });

  test("opens no menu without an id", () => {
    const { button, readMenu } = setup(undefined);

    button.click();
    expect([button.textContent, readMenu()]).toEqual(["", undefined]);
  });
});
