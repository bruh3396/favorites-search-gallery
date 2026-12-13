import { MobileFavoritesApp, MobileFavoritesAppClass } from "@/core/app/mobile_favorites/mobile_favorites_app";
import { describe, expect, test } from "vitest";
import { h, render } from "@/core/ui/h/h";
import MOBILE_FAVORITES_APP_CSS from "@/core/app/mobile_favorites/mobile_favorites_app.css?inline";
import { expectClassesStyled } from "@/testing/css_utilities";

describe("MobileFavoritesApp", () => {
  test("styles every class it sets", () => {
    expectClassesStyled(MobileFavoritesAppClass, MOBILE_FAVORITES_APP_CSS);
  });

  test("holds its children", () => {
    const app = render(document, () => <MobileFavoritesApp><div>Screen</div></MobileFavoritesApp>).result;

    expect(app.textContent).toBe("Screen");
  });
});
