import { MobileFavoritesScreen, MobileFavoritesScreenClass } from "@/core/app/favorites/mobile/screen/mobile_favorites_screen";
import { describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import MOBILE_FAVORITES_SCREEN_CSS from "@/core/app/favorites/mobile/screen/mobile_favorites_screen.css?inline";
import { expectClassesStyled } from "@/testing/css_utilities";

function renderScreen({ openDrawer = vi.fn(), openSettings = vi.fn() } = {}): HTMLElement {
  return render(document, () => (
    <MobileFavoritesScreen
      searchPanels={<div>Panels</div>}
      scrubberChild={<div>Scrubber</div>}
      progressChild={<i>Progress</i>}
      topEndChild={<span>Count</span>}
      statusChild={<span>Status</span>}
      bottomChild={<div>Search</div>}
      openDrawer={openDrawer}
      openSettings={openSettings}
    />
  )).result;
}

describe("MobileFavoritesScreen", () => {
  test("styles every class it sets", () => {
    expectClassesStyled(MobileFavoritesScreenClass, MOBILE_FAVORITES_SCREEN_CSS);
  });

  test("shows the search panels with the scrubber, progress, top bar's, status and bottom's children over them", () => {
    expect(renderScreen().textContent).toBe("PanelsScrubberProgressCountStatusSearch");
  });

  test("opens the drawer from its button", () => {
    const openDrawer = vi.fn();

    renderScreen({ openDrawer }).querySelector<HTMLButtonElement>("button[aria-label='Menu']")!.click();
    expect(openDrawer).toHaveBeenCalledOnce();
  });

  test("opens Settings from its button", () => {
    const openSettings = vi.fn();

    renderScreen({ openSettings }).querySelector<HTMLButtonElement>("button[aria-label='Settings']")!.click();
    expect(openSettings).toHaveBeenCalledOnce();
  });
});
