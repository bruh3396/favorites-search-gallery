import { MobileFavoritesSettingsDependencies, composeMobileFavoritesSettings } from "@/core/app/favorites/mobile/settings/mobile_favorites_settings_composer";
import { describe, expect, test, vi } from "vitest";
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
  mobileFavoritesPreferences: MobileFavoritesSettingsDependencies["mobileFavoritesPreferences"];
  backStack: MobileFavoritesSettingsDependencies["backStack"];
}

function setup(): Setup {
  const { mobileFavorites: mobileFavoritesPreferences } = createStoredTree(
    MOBILE_FAVORITES_APP_STORAGE_SCHEMA.preferences,
    new MemoryLocalKeyedValues(),
    ["mobileFavorites"]
  );
  const backStack: MobileFavoritesSettingsDependencies["backStack"] = {
    openLayer: vi.fn((open: Signal<boolean>) => {
      open.value = true;
    }),
    back: vi.fn()
  };
  const { result: root } = render(document, () => composeMobileFavoritesSettings({
    sharedPreferences: {
      postListEnabled: createStoredValue(false), theme: createStoredValue<Theme>("native"), colorScheme: createStoredValue<ColorScheme>("dark")
    },
    mobileFavoritesPreferences,
    open: new Signal(true),
    backStack,
    scheduler: new MemoryScheduler()
  }));
  return { root, mobileFavoritesPreferences, backStack };
}

function openChoicePicker(root: HTMLElement, label: string): HTMLElement {
  [...root.querySelectorAll("button")].find(button => button.textContent!.startsWith(label))!.click();
  return root.querySelector<HTMLElement>(`[role='radiogroup'][aria-label='${label}']`)!;
}

function readChoiceLabels(choicePicker: HTMLElement): string[] {
  return [...choicePicker.querySelectorAll("[role='radio']")].map(choice => choice.textContent);
}

describe("composeMobileFavoritesSettings", () => {
  test("groups its settings as desktop does, each choice showing its current value", () => {
    const { root } = setup();
    const settings = root.querySelector<HTMLElement>("section[aria-label='Settings']")!;

    expect([...settings.querySelectorAll("section")].map(section => section.textContent)).toEqual([
      "GeneralEnhanced Posts Page",
      "AppearanceThemeRule34Color SchemeDark",
      "TilesLayoutColumnTile SizeMediumQualityMedium"
    ]);
  });

  test("opens a choice's picker as a layer, offering the mobile layouts only", () => {
    const { root, backStack } = setup();

    expect([readChoiceLabels(openChoicePicker(root, "Layout")), vi.mocked(backStack.openLayer).mock.calls.length])
      .toEqual([["Row", "Square", "Column"], 1]);
  });

  test.each([
    { tileSizeLabel: "Small", columnCount: 4 },
    { tileSizeLabel: "Large", columnCount: 2 }
  ])("stores Tile Size $tileSizeLabel as $columnCount columns, closing the picker", ({ tileSizeLabel, columnCount }) => {
    const { root, mobileFavoritesPreferences, backStack } = setup();
    const choicePicker = openChoicePicker(root, "Tile Size");

    [...choicePicker.querySelectorAll<HTMLElement>("[role='radio']")].find(choice => choice.textContent === tileSizeLabel)!.click();
    expect([mobileFavoritesPreferences.grid.columnCount.value, vi.mocked(backStack.back).mock.calls.length]).toEqual([columnCount, 1]);
  });
});
