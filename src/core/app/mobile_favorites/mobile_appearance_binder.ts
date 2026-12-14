import { HostPage } from "@/core/boundary/ports/host_page/host_page";
import { SharedPreferences } from "@/core/app/shared/storage/shared_preferences";
import { THEME_DEFINITIONS } from "@/core/ui/theme/theme_definitions";
import { applyTheme } from "@/core/ui/theme/theme_applier";
import { effect } from "@/core/utils/reactive/signal";

export interface MobileAppearanceBinderDependencies {
  sharedPreferences: Pick<SharedPreferences, "theme" | "colorScheme">;
  hostPage: Pick<HostPage, "setChromeColor">;
}

export function bindMobileAppearance(appRoot: HTMLElement, { sharedPreferences, hostPage }: MobileAppearanceBinderDependencies): void {
  effect(() => {
    appRoot.style.colorScheme = sharedPreferences.colorScheme.value;
  });
  effect(() => {
    const themeDefinition = THEME_DEFINITIONS[sharedPreferences.theme.value];
    const { lightColors: lightThemeColors, darkColors: darkThemeColors } = themeDefinition;

    applyTheme(appRoot, themeDefinition);
    hostPage.setChromeColor((sharedPreferences.colorScheme.value === "dark" ? darkThemeColors : lightThemeColors).sunken);
  });
}
