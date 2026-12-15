import { SearchSyntaxGuide, SearchSyntaxGuideClass } from "@/core/app/favorites/mobile/help/search_syntax_guide";
import { describe, expect, test } from "vitest";
import { h, render } from "@/core/ui/h/h";
import SEARCH_SYNTAX_GUIDE_CSS from "@/core/app/favorites/mobile/help/search_syntax_guide.css?inline";
import { SearchBoxMirrorClass } from "@/core/ui/components/shared/search_box/search_box_mirror";
import { expectClassesStyled } from "@/testing/css_utilities";
import { scanSearchBoxTextSpans } from "@/core/app/shared/search_box_text_span_scanner";

function renderGuide(): HTMLElement {
  return render(document, () => <SearchSyntaxGuide getTextSpans={scanSearchBoxTextSpans} />).result;
}

describe("SearchSyntaxGuide", () => {
  test("names its sections by the syntax they teach, then the examples", () => {
    expect([...renderGuide().querySelectorAll("section")].map(section => section.ariaLabelledByElements?.[0].textContent))
      .toEqual(["Tags", "Groups", "Negation", "Wildcard", "Metadata", "Examples"]);
  });

  test("captions each query with what it matches", () => {
    const [firstRule] = renderGuide().querySelectorAll(`.${SearchSyntaxGuideClass.rule}`);

    const query = firstRule.querySelector(`.${SearchSyntaxGuideClass.query}`)!.textContent;
    const caption = firstRule.querySelector(`.${SearchSyntaxGuideClass.caption}`)!.textContent;

    expect([query, caption]).toEqual(["apple banana", "Both"]);
  });

  test("colors a query's group as the search box does", () => {
    const groupQuery = [...renderGuide().querySelectorAll(`.${SearchSyntaxGuideClass.query}`)].find(query => query.textContent === "( apple ~ banana )")!;

    expect([...groupQuery.querySelectorAll(`.${SearchBoxMirrorClass.span}`)].map(span => span.textContent)).toEqual(["(", "~", ")"]);
  });

  test("styles every class it sets", () => {
    expectClassesStyled(SearchSyntaxGuideClass, SEARCH_SYNTAX_GUIDE_CSS);
  });
});
