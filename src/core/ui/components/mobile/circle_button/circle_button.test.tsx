import { CircleButton, CircleButtonClass } from "@/core/ui/components/mobile/circle_button/circle_button";
import { describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import CIRCLE_BUTTON_CSS from "@/core/ui/components/mobile/circle_button/circle_button.css?inline";
import { Signal } from "@/core/utils/reactive/signal";
import { expectClassesStyled } from "@/testing/css_utilities";

describe("CircleButton", () => {
  test("names itself by its label, which it follows, and reports a tap", () => {
    const label = new Signal("Edit Search");
    const onClick = vi.fn<() => void>();
    const { result: circleButton } = render(document, () => <CircleButton icon="pencil" label={label} look="outlined" onClick={onClick} />);
    const labels = [circleButton.getAttribute("aria-label")];

    label.value = "Search";
    labels.push(circleButton.getAttribute("aria-label"));
    circleButton.click();
    expect([labels, onClick.mock.calls.length]).toEqual([["Edit Search", "Search"], 1]);
  });

  test("disables itself while its disabled value holds", () => {
    const disabled = new Signal(true);
    const { result: circleButton } = render(document, () => (
      <CircleButton icon="arrowUp" label="Ascending" look="outlined" disabled={disabled} onClick={vi.fn()} />
    ));
    const wasDisabled = circleButton.matches(":disabled");

    disabled.value = false;
    expect([wasDisabled, circleButton.matches(":disabled")]).toEqual([true, false]);
  });

  test("reports whether it is pressed while given a pressed value, which it follows", () => {
    const pressed = new Signal(false);
    const { result: circleButton } = render(document, () => (
      <CircleButton icon="arrowUp" label="Ascending" look="outlined" pressed={pressed} onClick={vi.fn()} />
    ));
    const { result: unpressableButton } = render(document, () => <CircleButton icon="add" label="Add" look="filled" onClick={vi.fn()} />);
    const wasPressed = circleButton.getAttribute("aria-pressed");

    pressed.value = true;
    expect([wasPressed, circleButton.getAttribute("aria-pressed"), unpressableButton.hasAttribute("aria-pressed")]).toEqual(["false", "true", false]);
  });

  test("applies the className it is given and sets its look", () => {
    const { result: circleButton } = render(document, () => <CircleButton icon="add" label="Add" look="filled" className="fsg-Test" onClick={vi.fn()} />);

    expect([circleButton.classList.contains("fsg-Test"), circleButton.dataset.look]).toEqual([true, "filled"]);
  });

  test("styles every class it sets", () => {
    expectClassesStyled(CircleButtonClass, CIRCLE_BUTTON_CSS);
  });
});
