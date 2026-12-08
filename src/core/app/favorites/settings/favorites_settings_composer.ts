import { Readable, computed } from "@/core/utils/reactive/signal";
import { SettingsScreen, SettingsScreenProps } from "@/core/ui/settings/settings_screen";
import { Confirmer } from "@/core/boundary/ports/confirmer/confirmer";
import { FAVORITES_TOOL_DEFINITIONS } from "@/core/app/favorites/favorites_tool";
import { ViewPane } from "@/core/ui/components/view_pane/view_pane";
import { ViewPaneContent } from "@/core/ui/components/view_pane/view_pane_content";
import { createFavoritesSettingDescriptors } from "@/core/app/favorites/settings/favorites_setting_descriptors";
import { h } from "@/core/ui/h/h";

export interface FavoritesSettingsDependencies {
  favoritesSettingDescriptors: ReturnType<typeof createFavoritesSettingDescriptors>;
  splitViewTabActive: Readable<boolean>;
  confirmer: Pick<Confirmer, "confirm">;
  resetSettings: () => void;
}

type FavoritesSetting = keyof FavoritesSettingsDependencies["favoritesSettingDescriptors"];

export function composeFavoritesSettings(dependencies: FavoritesSettingsDependencies): HTMLElement {
  const { favoritesSettingDescriptors, splitViewTabActive, confirmer, resetSettings } = dependencies;
  const settingsLayout: SettingsScreenProps<FavoritesSetting>["settingsLayout"] = [
    { title: "General", settingIds: ["lightboxMode", "postListEnabled", "nativeHeaderVisible"] },
    { title: "Appearance", settingIds: ["theme", "colorScheme"] },
    { title: computed(() => (splitViewTabActive.value ? "Grid · Split View" : "Grid")), settingIds: ["layout", "tileSize"] },
    { title: "Tiles", settingIds: ["thumbnailQuality", "tileHeartVisibility"] }
  ];
  const confirmResetSettings = (): void => {
    if (confirmer.confirm("Reset settings to their defaults?")) {
      resetSettings();
    }
  };
  return h(
    ViewPane,
    { title: FAVORITES_TOOL_DEFINITIONS.settings.label, actions: [{ label: "Reset Settings", icon: "rotateCcw", onClick: confirmResetSettings }] },
    h(ViewPaneContent, {}, h(SettingsScreen<FavoritesSetting>, { settingsLayout, settingDescriptors: favoritesSettingDescriptors, controlSize: "small" }))
  );
}
