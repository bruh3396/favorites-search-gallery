import { CardRow, CardRowClass } from "@/core/ui/components/mobile/card_row/card_row";
import { describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import CARD_ROW_CSS from "@/core/ui/components/mobile/card_row/card_row.css?inline";
import { expectClassesStyled } from "@/testing/css_utilities";

describe("CardRow", () => {
  test("links to its address in a new tab", () => {
    const { result: cardRow } = render(document, () => <CardRow label="Changelog" icon="fileText" href="https://example.com/changelog" />);

    expect([cardRow.tagName, cardRow.textContent, cardRow.getAttribute("href"), cardRow.getAttribute("target")])
      .toEqual(["A", "Changelog", "https://example.com/changelog", "_blank"]);
  });

  test("reports a tap as a button when given a click handler", () => {
    const onClick = vi.fn<() => void>();
    const { result: cardRow } = render(document, () => <CardRow label="Theme" trailingChild="Dusk" onClick={onClick} />);

    cardRow.click();
    expect([cardRow.tagName, cardRow.textContent, onClick.mock.calls.length]).toEqual(["BUTTON", "ThemeDusk", 1]);
  });

  test("trails a chevron when asked, in place of a trailing child", () => {
    const { result: cardRow } = render(document, () => <CardRow label="Search Syntax" chevron onClick={vi.fn()} />);

    expect([cardRow.textContent, cardRow.querySelectorAll("svg").length]).toEqual(["Search Syntax", 1]);
  });

  test("renders a plain row holding its trailing child otherwise", () => {
    const { result: cardRow } = render(document, () => <CardRow label="Enhanced Posts Page" trailingChild={<button type="button">On</button>} />);

    expect([cardRow.tagName, cardRow.querySelector("button")!.textContent]).toEqual(["DIV", "On"]);
  });

  test("styles every class it sets", () => {
    expectClassesStyled(CardRowClass, CARD_ROW_CSS);
  });
});
