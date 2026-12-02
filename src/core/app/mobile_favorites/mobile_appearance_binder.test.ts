import { describe, expect, onTestFinished, test } from "vitest";
import { ColorScheme } from "@/core/boundary/environment/color_scheme";
import { MemoryHostPage } from "@/adapters/memory/ports/host_page/memory_host_page";
import { StoredValue } from "@/core/utils/storage/stored_value";
import { THEME_DEFINITIONS } from "@/core/ui/theme/theme_definitions";
import { Theme } from "@/core/ui/theme/theme";
import { bindMobileAppearance } from "@/core/app/mobile_favorites/mobile_appearance_binder";
import { createStoredValue } from "@/testing/stored_value";
import { render } from "@/core/ui/h/h";

interface Setup {
  appRoot: HTMLElement;
  hostPage: MemoryHostPage;
  theme: StoredValue<Theme>;
  colorScheme: StoredValue<ColorScheme>;
}

function setup(): Setup {
  const appRoot = document.createElement("div");
  const theme = createStoredValue<Theme>("ink");
  const colorScheme = createStoredValue<ColorScheme>("dark");
  const hostPage = new MemoryHostPage();
  const { dispose } = render(document, () => bindMobileAppearance(appRoot, { sharedPreferences: { theme, colorScheme }, hostPage }));

  onTestFinished(dispose);
  return { appRoot, hostPage, theme, colorScheme };
}

describe("bindMobileAppearance", () => {
  test("applies the color scheme and theme to the app root", () => {
    const { appRoot } = setup();
    const { lightColors: lightThemeColors, darkColors: darkThemeColors } = THEME_DEFINITIONS.ink;

    expect([appRoot.style.colorScheme, appRoot.style.getPropertyValue("--fsg-theme-accent")])
      .toEqual(["dark", `light-dark(${lightThemeColors.accent}, ${darkThemeColors.accent})`]);
  });

  test("colors the browser's chrome with the theme's sunken color in the current scheme", () => {
    const { hostPage } = setup();

    expect(hostPage.chromeColor).toBe(THEME_DEFINITIONS.ink.darkColors.sunken);
  });

  test("recolors the browser's chrome on every theme or scheme change", () => {
    const { hostPage, theme, colorScheme } = setup();

    theme.set("cherry");
    const cherryDark = hostPage.chromeColor;

    colorScheme.set("light");
    expect([cherryDark, hostPage.chromeColor]).toEqual([THEME_DEFINITIONS.cherry.darkColors.sunken, THEME_DEFINITIONS.cherry.lightColors.sunken]);
  });
});
