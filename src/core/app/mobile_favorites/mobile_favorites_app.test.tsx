import { MobileFavoritesApp, MobileFavoritesAppClass } from "@/core/app/mobile_favorites/mobile_favorites_app";
import { describe, expect, test } from "vitest";
import { h, render } from "@/core/ui/h/h";
import MOBILE_FAVORITES_APP_CSS from "@/core/app/mobile_favorites/mobile_favorites_app.css?inline";
import { expectClassesStyled } from "@/testing/css_utilities";

describe("MobileFavoritesApp", () => {
  test("styles every class it sets", () => {
    expectClassesStyled(MobileFavoritesAppClass, MOBILE_FAVORITES_APP_CSS);
  });

  test("shows the search panels with the top bar's and bottom's children over them", () => {
    const app = render(document, () => (
      <MobileFavoritesApp searchPanels={<div>Panels</div>} topEndChild={<span>Count</span>} bottomChild={<div>Search</div>} />
    )).result;

    expect(app.textContent).toBe("PanelsCountSearch");
  });
});
