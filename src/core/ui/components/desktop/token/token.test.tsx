import { Mock, describe, expect, onTestFinished, test, vi } from "vitest";
import { Token, TokenClass } from "@/core/ui/components/desktop/token/token";
import { h, render } from "@/core/ui/h/h";
import { Signal } from "@/core/utils/reactive/signal";
import TOKEN_CSS from "@/core/ui/components/desktop/token/token.css?inline";
import { expectClassesStyled } from "@/testing/css_utilities";

interface Setup {
  button: HTMLButtonElement;
  selected: Signal<boolean>;
  onMiddleClick: Mock<() => void>;
  readMenu: () => string[];
}

function setup(): Setup {
  const selected = new Signal(false);
  const onMiddleClick: Mock<() => void> = vi.fn();
  const { result: element, dispose } = render(document, () => (
    <Token
      label="solo"
      selected={selected}
      listItems={() => [{ label: "Copy", icon: "copy", onChoose: vi.fn() }]}
      onMiddleClick={onMiddleClick}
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
    selected,
    onMiddleClick,
    readMenu: () => [...document.querySelectorAll("[role=menu] [role^=menuitem]")].map(item => item.textContent ?? "")
  };
}

function renderBareToken(): HTMLButtonElement {
  const { result: element, dispose } = render(document, () => <Token label="solo" listItems={() => []} />);

  document.body.append(element);
  onTestFinished(() => {
    dispose();
    element.remove();
  });
  return element as HTMLButtonElement;
}

function dispatchAuxclick(target: HTMLElement, button = 1): MouseEvent {
  const event = new MouseEvent("auxclick", { bubbles: true, cancelable: true, button });

  target.dispatchEvent(event);
  return event;
}

describe("Token", () => {
  test("styles every class it sets", () => {
    expectClassesStyled(TokenClass, TOKEN_CSS);
  });

  test("marks itself selected, following the selection", () => {
    const { button, selected } = setup();
    const before = button.dataset.selected;

    selected.value = true;
    expect([before, button.dataset.selected]).toEqual(["false", "true"]);
  });

  test("marks itself unselected without a selection", () => {
    expect(renderBareToken().dataset.selected).toBe("false");
  });

  test("lets a middle click through without a middle click handler", () => {
    expect(dispatchAuxclick(renderBareToken()).defaultPrevented).toBe(false);
  });

  test("opens its menu on a click", () => {
    const { button, readMenu } = setup();

    button.click();
    expect(readMenu()).toEqual(["Copy"]);
  });

  test("reports a middle click without letting it bubble or opening the menu", () => {
    const { button, onMiddleClick, readMenu } = setup();
    const onAuxclick = vi.fn();

    document.body.addEventListener("auxclick", onAuxclick);
    onTestFinished(() => document.body.removeEventListener("auxclick", onAuxclick));
    const event = dispatchAuxclick(button);

    expect([onMiddleClick.mock.calls.length, event.defaultPrevented, onAuxclick.mock.calls.length, readMenu()]).toEqual([1, true, 0, []]);
  });

  test("ignores other auxiliary buttons", () => {
    const { button, onMiddleClick } = setup();

    dispatchAuxclick(button, 2);
    expect(onMiddleClick.mock.calls.length).toBe(0);
  });
});
