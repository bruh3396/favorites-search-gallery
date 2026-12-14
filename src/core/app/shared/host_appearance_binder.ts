import { Readable, effect } from "@/core/utils/reactive/signal";
import { HostPage } from "@/core/boundary/ports/host_page/host_page";
import { SharedPreferences } from "@/core/app/shared/storage/shared_preferences";
import { THEME_DEFINITIONS } from "@/core/ui/theme/theme_definitions";
import { Theme } from "@/core/ui/theme/theme";
import { applyGlass } from "@/core/ui/theme/glass_applier";
import { applyTheme } from "@/core/ui/theme/theme_applier";

export interface HostAppearanceBinderDependencies {
  sharedPreferences: Pick<SharedPreferences, "theme" | "glassEnabled" | "colorScheme">;
  hostPage: Pick<HostPage, "setTheme" | "clearTheme">;
  previewedTheme?: Readable<Theme | null>;
}

export function bindHostAppearance(appRoot: HTMLElement, { sharedPreferences, hostPage, previewedTheme }: HostAppearanceBinderDependencies): void {
  effect(() => {
    appRoot.style.colorScheme = sharedPreferences.colorScheme.value;
  });
  effect(() => {
    const theme = previewedTheme?.value ?? sharedPreferences.theme.value;
    const themeDefinition = THEME_DEFINITIONS[theme];

    applyTheme(appRoot, themeDefinition);

    if (theme === "native") {
      hostPage.clearTheme();
    } else {
      hostPage.setTheme(themeDefinition);
    }
  });
  effect(() => {
    applyGlass(appRoot, { glassEnabled: sharedPreferences.glassEnabled.value });
  });
}
