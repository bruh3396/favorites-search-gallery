import { Readable, computed } from "@/core/utils/reactive/signal";
import { SettingsScreen, SettingsScreenProps } from "@/core/ui/settings/settings_screen";
import { Confirmer } from "@/core/boundary/ports/confirmer/confirmer";
import { FAVORITES_SIDE_PANEL_DEFINITIONS } from "@/core/app/favorites/desktop/side_panels/favorites_side_panel_definitions";
import { SidePanel } from "@/core/ui/components/desktop/side_panel/side_panel";
import { SidePanelContent } from "@/core/ui/components/desktop/side_panel/side_panel_content";
import { createFavoritesSettingDescriptors } from "@/core/app/favorites/desktop/side_panels/settings/favorites_setting_descriptors";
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
    { title: "General", settingIds: ["lightboxMode", "postListEnabled"] },
    { title: "Appearance", settingIds: ["theme", "colorScheme", "glassEnabled"] },
    {
      title: computed(() => (splitViewTabActive.value ? "Tiles · Split View" : "Tiles")),
      settingIds: ["layout", "tileSize", "thumbnailQuality", "tileHeartVisibility"]
    }
  ];
  const confirmResetSettings = (): void => {
    if (confirmer.confirm("Reset settings to their defaults?")) {
      resetSettings();
    }
  };
  return h(
    SidePanel,
    { title: FAVORITES_SIDE_PANEL_DEFINITIONS.settings.label, actions: [{ label: "Reset Settings", icon: "rotateCcw", onClick: confirmResetSettings }] },
    h(SidePanelContent, {}, h(SettingsScreen<FavoritesSetting>, { settingsLayout, settingDescriptors: favoritesSettingDescriptors, controlSize: "small" }))
  );
}
