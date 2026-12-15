import { SidePanel, SidePanelClass, SidePanelProps } from "@/core/ui/components/desktop/side_panel/side_panel";
import { describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import SIDE_PANEL_CSS from "@/core/ui/components/desktop/side_panel/side_panel.css?inline";
import { Signal } from "@/core/utils/reactive/signal";
import { expectClassesStyled } from "@/testing/css_utilities";

function setup(sidePanelActions: NonNullable<SidePanelProps["actions"]> = []): HTMLElement {
  return render(document, () => (
    <SidePanel title="Settings" actions={sidePanelActions}>
      <p>Body</p>
    </SidePanel>
  )).result;
}

function findAction(element: HTMLElement, label: string): HTMLButtonElement {
  return element.querySelector<HTMLButtonElement>(`button[aria-label='${label}']`)!;
}

describe("SidePanel", () => {
  test("styles every class it sets", () => {
    expectClassesStyled(SidePanelClass, SIDE_PANEL_CSS);
  });

  test("shows its title as a heading and its children", () => {
    const element = setup();

    expect([element.querySelector("h2")?.textContent, element.querySelector("p")?.textContent]).toEqual(["Settings", "Body"]);
  });

  test("keeps its search out of its content", () => {
    const search = document.createElement("input");
    const element = render(document, () => (
      <SidePanel title="Shortcuts" searchChild={search}>
        <p>Body</p>
      </SidePanel>
    )).result;
    const content = element.querySelector(`.${SidePanelClass.content}`)!;

    expect([element.contains(search), content.contains(search), content.textContent]).toEqual([true, false, "Body"]);
  });

  test("calls an action when its button is clicked", () => {
    const onClick = vi.fn();
    const element = setup([{ label: "Reset all", icon: "rotateCcw", onClick }]);

    findAction(element, "Reset all").click();
    expect(onClick).toHaveBeenCalledOnce();
  });

  test("follows an action's disabled signal", () => {
    const disabled = new Signal(true);
    const button = findAction(setup([{ label: "Reset all", icon: "rotateCcw", disabled, onClick: vi.fn() }]), "Reset all");
    const wasDisabled = button.disabled;

    disabled.value = false;
    expect([wasDisabled, button.disabled]).toEqual([true, false]);
  });

  test("follows an action's label signal", () => {
    const label = new Signal("Expand all");
    const element = setup([{ label, icon: "add", onClick: vi.fn() }]);

    label.value = "Collapse all";
    expect(findAction(element, "Collapse all").title).toBe("Collapse all");
  });

  test("enables an action without a disabled signal", () => {
    expect(findAction(setup([{ label: "Reset all", icon: "rotateCcw", onClick: vi.fn() }]), "Reset all").disabled).toBe(false);
  });
});
