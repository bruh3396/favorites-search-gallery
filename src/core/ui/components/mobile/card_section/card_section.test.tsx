import { CardSection, CardSectionClass } from "@/core/ui/components/mobile/card_section/card_section";
import { describe, expect, test } from "vitest";
import { h, render } from "@/core/ui/h/h";
import CARD_SECTION_CSS from "@/core/ui/components/mobile/card_section/card_section.css?inline";
import { Signal } from "@/core/utils/reactive/signal";
import { expectClassesStyled } from "@/testing/css_utilities";

describe("CardSection", () => {
  test("names itself by its title, which it follows, above its rows", () => {
    const title = new Signal("General");
    const { result: section } = render(document, () => <CardSection title={title}><button type="button">Theme</button></CardSection>);
    const titles = [section.ariaLabelledByElements?.[0].textContent];

    title.value = "Appearance";
    titles.push(section.ariaLabelledByElements?.[0].textContent);
    expect([titles, section.textContent]).toEqual([["General", "Appearance"], "AppearanceTheme"]);
  });

  test("styles every class it sets", () => {
    expectClassesStyled(CardSectionClass, CARD_SECTION_CSS);
  });
});
