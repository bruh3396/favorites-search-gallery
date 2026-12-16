import { MobileFavoritesSettingsDependencies, composeMobileFavoritesSettings } from "@/core/app/favorites/mobile/settings/mobile_favorites_settings_composer";
import { describe, expect, test, vi } from "vitest";
import { BottomSheetClass } from "@/core/ui/components/mobile/bottom_sheet/bottom_sheet";
import { ColorScheme } from "@/core/boundary/environment/color_scheme";
import { MOBILE_FAVORITES_APP_STORAGE_SCHEMA } from "@/core/app/favorites/mobile/mobile_favorites_app_storage_schema";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { Signal } from "@/core/utils/reactive/signal";
import { Theme } from "@/core/ui/theme/theme";
import { createStoredTree } from "@/core/utils/storage/stored_tree";
import { createStoredValue } from "@/testing/stored_value";
import { render } from "@/core/ui/h/h";

interface Setup {
  root: HTMLElement;
  sharedPreferences: MobileFavoritesSettingsDependencies["sharedPreferences"];
  mobileFavoritesPreferences: MobileFavoritesSettingsDependencies["mobileFavoritesPreferences"];
  backStack: MobileFavoritesSettingsDependencies["backStack"];
}

function setup(): Setup {
  const localKeyedValues = new MemoryLocalKeyedValues();

  localKeyedValues.set("mobileFavorites", { grid: { layout: "column", columnCount: 3, thumbnailQuality: "medium", tileHeartVisibility: "off" } });
  const { mobileFavorites: mobileFavoritesPreferences } = createStoredTree(
    MOBILE_FAVORITES_APP_STORAGE_SCHEMA.preferences,
    localKeyedValues,
    ["mobileFavorites"]
  );
  const sharedPreferences = {
    postListEnabled: createStoredValue(false), theme: createStoredValue<Theme>("native"), colorScheme: createStoredValue<ColorScheme>("dark")
  };
  const backStack: MobileFavoritesSettingsDependencies["backStack"] = {
    openLayer: vi.fn((open: Signal<boolean>) => {
      open.value = true;
    }),
    back: vi.fn()
  };
  const { result: root } = render(document, () => composeMobileFavoritesSettings({
    sharedPreferences, mobileFavoritesPreferences, open: new Signal(true), backStack, scheduler: new MemoryScheduler()
  }));
  return { root, sharedPreferences, mobileFavoritesPreferences, backStack };
}

function readTileLabels(root: HTMLElement): (string | null)[] {
  return [...root.querySelectorAll("section[aria-label='Settings'] button")].map(button => button.getAttribute("aria-label"));
}

function tapTile(root: HTMLElement, label: string): void {
  root.querySelector<HTMLElement>(`section[aria-label='Settings'] button[aria-label^='${label}:']`)!.click();
}

describe("composeMobileFavoritesSettings", () => {
  test("shows every setting as a tile with its current value", () => {
    const { root } = setup();

    const tileLabels = ["Layout: Column", "Tile Size: Medium", "Quality: Medium", "Heart: Off", "Theme: Rule34", "Color Scheme: Dark", "Posts Page: Site"];

    expect(readTileLabels(root)).toEqual(tileLabels);
  });

  test("cycles a setting to its next value when its tile is tapped", () => {
    const { root, mobileFavoritesPreferences } = setup();

    tapTile(root, "Layout");
    tapTile(root, "Heart");
    expect([mobileFavoritesPreferences.grid.layout.value, mobileFavoritesPreferences.grid.tileHeartVisibility.value]).toEqual(["square", "always"]);
  });

  test("stores the next Tile Size as its column count", () => {
    const { root, mobileFavoritesPreferences } = setup();

    tapTile(root, "Tile Size");
    expect(mobileFavoritesPreferences.grid.columnCount.value).toBe(2);
  });

  test("cycles the shared Color Scheme and Posts Page", () => {
    const { root, sharedPreferences } = setup();

    tapTile(root, "Color Scheme");
    tapTile(root, "Posts Page");
    expect([sharedPreferences.colorScheme.value, sharedPreferences.postListEnabled.value]).toEqual(["light", true]);
  });

  test("cycles Quality to its next value", () => {
    const { root, mobileFavoritesPreferences } = setup();

    tapTile(root, "Quality");
    expect(mobileFavoritesPreferences.grid.thumbnailQuality.value).toBe("high");
  });

  test.each(["Settings", "Theme"])("closes the %s sheet from its scrim", label => {
    const { root, backStack } = setup();

    root.querySelector<HTMLElement>(`section[aria-label='${label}']`)!.parentElement!.querySelector<HTMLElement>(`.${BottomSheetClass.scrim}`)!.click();
    expect(backStack.back).toHaveBeenCalledOnce();
  });

  test("picks a theme from a list opened over the sheet, closing the list", () => {
    const { root, sharedPreferences, backStack } = setup();

    tapTile(root, "Theme");
    [...root.querySelectorAll<HTMLElement>("[role='radiogroup'][aria-label='Theme'] [role='radio']")].find(choice => choice.textContent === "Frost")!.click();
    expect([sharedPreferences.theme.value, vi.mocked(backStack.openLayer).mock.calls.length, vi.mocked(backStack.back).mock.calls.length])
      .toEqual(["frost", 1, 1]);
  });
});
