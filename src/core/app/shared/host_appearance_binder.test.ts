import { describe, expect, onTestFinished, test } from "vitest";
import { ColorScheme } from "@/core/boundary/environment/color_scheme";
import { MemoryHostPage } from "@/adapters/memory/ports/host_page/memory_host_page";
import { Signal } from "@/core/utils/reactive/signal";
import { StoredValue } from "@/core/utils/storage/stored_value";
import { THEME_DEFINITIONS } from "@/core/ui/theme/theme_definitions";
import { Theme } from "@/core/ui/theme/theme";
import { bindHostAppearance } from "@/core/app/shared/host_appearance_binder";
import { createStoredValue } from "@/testing/stored_value";
import { render } from "@/core/ui/h/h";

function readAccent(appRoot: HTMLElement): string {
  return appRoot.style.getPropertyValue("--fsg-theme-accent");
}

function accentOf(theme: Theme): string {
  const { lightColors: lightThemeColors, darkColors: darkThemeColors } = THEME_DEFINITIONS[theme];
  return `light-dark(${lightThemeColors.accent}, ${darkThemeColors.accent})`;
}

interface Setup {
  appRoot: HTMLElement;
  hostPage: MemoryHostPage;
  theme: StoredValue<Theme>;
  glassEnabled: StoredValue<boolean>;
  colorScheme: StoredValue<ColorScheme>;
}

function setup(previewedTheme?: Signal<Theme | null>): Setup {
  const appRoot = document.createElement("div");
  const theme = createStoredValue<Theme>("ink");
  const glassEnabled = createStoredValue(false);
  const colorScheme = createStoredValue<ColorScheme>("dark");
  const hostPage = new MemoryHostPage();
  const sharedPreferences = { theme, glassEnabled, colorScheme };
  const { dispose } = render(document, () => bindHostAppearance(appRoot, { sharedPreferences, hostPage, previewedTheme }));

  onTestFinished(dispose);
  return { appRoot, hostPage, theme, glassEnabled, colorScheme };
}

describe("bindHostAppearance", () => {
  test("applies the color scheme and theme to the app root", () => {
    const { appRoot } = setup();

    expect([appRoot.style.colorScheme, readAccent(appRoot)]).toEqual(["dark", accentOf("ink")]);
  });

  test("follows a change to the color scheme or theme", () => {
    const { appRoot, theme, colorScheme } = setup();

    colorScheme.set("light");
    theme.set("cherry");
    expect([appRoot.style.colorScheme, readAccent(appRoot)]).toEqual(["light", accentOf("cherry")]);
  });

  test("shows a previewed theme over the stored one until the preview ends", () => {
    const previewedTheme = new Signal<Theme | null>("frost");
    const { appRoot } = setup(previewedTheme);
    const previewedAccent = readAccent(appRoot);

    previewedTheme.value = null;
    expect([previewedAccent, readAccent(appRoot)]).toEqual([accentOf("frost"), accentOf("ink")]);
  });

  test("follows the glass preference on the app root", () => {
    const { appRoot, glassEnabled } = setup();
    const wasGlass = appRoot.hasAttribute("data-glass");

    glassEnabled.set(true);
    expect([wasGlass, appRoot.hasAttribute("data-glass")]).toEqual([false, true]);
  });

  test("hands the shown theme to the host page, previewed or stored", () => {
    const previewedTheme = new Signal<Theme | null>("frost");
    const { hostPage, theme } = setup(previewedTheme);
    const previewedThemeDefinition = hostPage.themeDefinition;

    previewedTheme.value = null;
    theme.set("cherry");
    expect([previewedThemeDefinition, hostPage.themeDefinition]).toEqual([THEME_DEFINITIONS.frost, THEME_DEFINITIONS.cherry]);
  });

  test("clears the host page's theme for the native theme, the site's own look", () => {
    const { hostPage, theme } = setup();
    const storedThemeDefinition = hostPage.themeDefinition;

    theme.set("native");
    expect([storedThemeDefinition, hostPage.themeDefinition]).toEqual([THEME_DEFINITIONS.ink, null]);
  });
});
