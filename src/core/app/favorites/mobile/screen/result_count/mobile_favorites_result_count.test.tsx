import { MobileFavoritesResultCount, MobileFavoritesResultCountClass } from "@/core/app/favorites/mobile/screen/result_count/mobile_favorites_result_count";
import { describe, expect, test } from "vitest";
import { h, render } from "@/core/ui/h/h";
import MOBILE_FAVORITES_RESULT_COUNT_CSS from "@/core/app/favorites/mobile/screen/result_count/mobile_favorites_result_count.css?inline";
import { Signal } from "@/core/utils/reactive/signal";
import { expectClassesStyled } from "@/testing/css_utilities";

function renderResultCount(resultCount: Signal<number>): HTMLElement {
  return render(document, () => <MobileFavoritesResultCount resultCount={resultCount} />).result;
}

describe("MobileFavoritesResultCount", () => {
  test("styles every class it sets", () => {
    expectClassesStyled(MobileFavoritesResultCountClass, MOBILE_FAVORITES_RESULT_COUNT_CSS);
  });

  test("counts the results", () => {
    const resultCount = new Signal(8_912);
    const element = renderResultCount(resultCount);
    const shownCount = element.textContent;

    resultCount.value = 20;
    expect([shownCount, element.textContent]).toEqual(["8,912Results", "20Results"]);
  });

  test("names a single result in the singular", () => {
    expect(renderResultCount(new Signal(1)).textContent).toBe("1Result");
  });
});
