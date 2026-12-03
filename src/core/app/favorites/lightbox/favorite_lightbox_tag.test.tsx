import { FavoriteLightboxTag, FavoriteLightboxTagClass } from "@/core/app/favorites/lightbox/favorite_lightbox_tag";
import { Mock, describe, expect, onTestFinished, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import LIGHTBOX_TAG_CSS from "@/core/app/favorites/lightbox/favorite_lightbox_tag.css?inline";
import { Signal } from "@/core/utils/reactive/signal";
import { expectClassesStyled } from "@/testing/css_utilities";

interface Setup {
  button: HTMLButtonElement;
  isFiltered: Signal<boolean>;
  openSearchPage: Mock<() => void>;
  readMenu: () => string[];
}

function setup(): Setup {
  const isFiltered = new Signal(false);
  const openSearchPage: Mock<() => void> = vi.fn();
  const { result: element, dispose } = render(document, () => (
    <FavoriteLightboxTag
      tag="solo"
      isFiltered={isFiltered}
      listItems={() => [{ label: "Copy", icon: "copy", onChoose: vi.fn() }]}
      openSearchPage={openSearchPage}
    />
  ));
  const container = document.createElement("div");

  container.append(element);
  document.body.append(container);
  onTestFinished(() => {
    dispose();
    container.remove();
  });
  return {
    button: container.querySelector("button")!,
    isFiltered,
    openSearchPage,
    readMenu: () => [...document.querySelectorAll("[role=menu] [role^=menuitem]")].map(item => item.textContent ?? "")
  };
}

function dispatchAuxclick(target: HTMLElement, button = 1): MouseEvent {
  const event = new MouseEvent("auxclick", { bubbles: true, cancelable: true, button });

  target.dispatchEvent(event);
  return event;
}

describe("FavoriteLightboxTag", () => {
  test("styles every class it sets", () => {
    expectClassesStyled(FavoriteLightboxTagClass, LIGHTBOX_TAG_CSS);
  });

  test("marks itself filtered, following the filter", () => {
    const { button, isFiltered } = setup();
    const before = button.dataset.filtered;

    isFiltered.value = true;
    expect([before, button.dataset.filtered]).toEqual(["false", "true"]);
  });

  test("opens its menu on a click", () => {
    const { button, readMenu } = setup();

    button.click();
    expect(readMenu()).toEqual(["Copy"]);
  });

  test("opens the search page on a middle click without reaching the lightbox or opening the menu", () => {
    const { button, openSearchPage, readMenu } = setup();
    const onAuxclick = vi.fn();

    document.body.addEventListener("auxclick", onAuxclick);
    onTestFinished(() => document.body.removeEventListener("auxclick", onAuxclick));
    const event = dispatchAuxclick(button);

    expect([openSearchPage.mock.calls.length, event.defaultPrevented, onAuxclick.mock.calls.length, readMenu()]).toEqual([1, true, 0, []]);
  });

  test("ignores other auxiliary buttons", () => {
    const { button, openSearchPage } = setup();

    dispatchAuxclick(button, 2);
    expect(openSearchPage.mock.calls.length).toBe(0);
  });
});
