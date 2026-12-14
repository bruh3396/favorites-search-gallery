import { ViewPaneContent, ViewPaneContentClass } from "@/core/ui/components/desktop/view_pane/view_pane_content";
import { describe, expect, test } from "vitest";
import { h, render } from "@/core/ui/h/h";
import VIEW_PANE_CONTENT_CSS from "@/core/ui/components/desktop/view_pane/view_pane_content.css?inline";
import { expectClassesStyled } from "@/testing/css_utilities";

function setup(subheader: HTMLElement, footer: HTMLElement): { element: HTMLElement; body: Element } {
  const element = render(document, () => (
    <ViewPaneContent subheaderChild={subheader} footerChild={footer}>
      <p>Body</p>
    </ViewPaneContent>
  )).result;
  return { element, body: element.querySelector(`.${ViewPaneContentClass.body}`)! };
}

describe("ViewPaneContent", () => {
  test("styles every class it sets", () => {
    expectClassesStyled(ViewPaneContentClass, VIEW_PANE_CONTENT_CSS);
  });

  test("keeps its subheader out of the scrolling body", () => {
    const subheader = document.createElement("nav");
    const { element, body } = setup(subheader, document.createElement("small"));

    expect([element.contains(subheader), body.contains(subheader), body.textContent]).toEqual([true, false, "Body"]);
  });

  test("keeps its footer out of the scrolling body", () => {
    const footer = document.createElement("small");
    const { element, body } = setup(document.createElement("nav"), footer);

    expect([element.contains(footer), body.contains(footer), body.textContent]).toEqual([true, false, "Body"]);
  });
});
