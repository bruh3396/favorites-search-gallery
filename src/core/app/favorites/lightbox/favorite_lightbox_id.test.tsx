import { FavoriteLightboxId, FavoriteLightboxIdClass } from "@/core/app/favorites/lightbox/favorite_lightbox_id";
import { Mock, describe, expect, onTestFinished, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import FAVORITE_LIGHTBOX_ID_CSS from "@/core/app/favorites/lightbox/favorite_lightbox_id.css?inline";
import { Signal } from "@/core/utils/reactive/signal";
import { expectClassesStyled } from "@/testing/css_utilities";

interface Setup {
  postId: Signal<string | undefined>;
  copyPostId: Mock<(postId: string) => void>;
  findInAll: Mock<() => void>;
  openPostPage: Mock<() => void>;
  button: HTMLButtonElement;
  readMenu: () => string[] | undefined;
  chooseItem: (label: string) => void;
}

function setup(shownPostId: string | undefined): Setup {
  const postId = new Signal<string | undefined>(shownPostId);
  const copyPostId = vi.fn<(postId: string) => void>();
  const findInAll = vi.fn<() => void>();
  const openPostPage = vi.fn<() => void>();
  const { result: heading, dispose } = render(document, () => (
    <FavoriteLightboxId postId={postId} copyPostId={copyPostId} findInAll={findInAll} openPostPage={openPostPage} />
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
  return { postId, copyPostId, findInAll, openPostPage, button: heading.querySelector("button")!, readMenu, chooseItem };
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
    expect(readMenu()).toEqual(["Copy", "Find in All", "Post Page"]);
  });

  test("asks to copy the id it shows", () => {
    const { copyPostId, button, chooseItem } = setup("12");

    button.click();
    chooseItem("Copy");
    expect(copyPostId.mock.calls).toEqual([["12"]]);
  });

  test("asks to find it in all favorites", () => {
    const { findInAll, button, chooseItem } = setup("12");

    button.click();
    chooseItem("Find in All");
    expect(findInAll).toHaveBeenCalledOnce();
  });

  test("asks to open its post page", () => {
    const { openPostPage, button, chooseItem } = setup("12");

    button.click();
    chooseItem("Post Page");
    expect(openPostPage).toHaveBeenCalledOnce();
  });

  test("opens no menu without an id", () => {
    const { button, readMenu } = setup(undefined);

    button.click();
    expect([button.textContent, readMenu()]).toEqual(["", undefined]);
  });
});
