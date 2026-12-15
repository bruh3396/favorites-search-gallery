import { GRID_LAYOUT_KINDS, GRID_LAYOUT_KIND_DEFINITIONS } from "@/core/ui/post_grid/grid_layout_kind";
import { LIGHTBOX_MODES, LIGHTBOX_MODE_DEFINITIONS } from "@/core/features/lightbox/lightbox_mode";
import { THEMES, THEME_DEFINITIONS, Theme } from "@/core/ui/theme/theme";
import { THUMBNAIL_QUALITIES, THUMBNAIL_QUALITY_DEFINITIONS } from "@/core/features/thumbnails/thumbnail_quality";
import { TILE_HEART_VISIBILITIES, TILE_HEART_VISIBILITY_DEFINITIONS } from "@/core/ui/post_grid/tile/tile_heart_visibility";
import { COLOR_SCHEMES } from "@/core/boundary/environment/color_scheme";
import { COLOR_SCHEME_DEFINITIONS } from "@/core/ui/theme/color_scheme_definitions";
import { FAVORITES_SETTING_RANGES } from "@/core/app/favorites/desktop/side_panels/settings/favorites_setting_ranges";
import { FavoritesPreferences } from "@/core/app/favorites/desktop/favorites_preferences";
import { FocusedFavoritesGridPreferences } from "@/core/app/favorites/desktop/side_panels/settings/focused_favorites_grid_preferences";
import { SettingDescriptor } from "@/core/ui/settings/setting_descriptor";
import { SharedPreferences } from "@/core/app/shared/storage/shared_preferences";
import { computed } from "@/core/utils/reactive/signal";
import { pluck } from "@/core/utils/collection/record_utilities";

interface FavoritesSettingDescriptorsDependencies {
  favoritesPreferences: Pick<FavoritesPreferences, "grid" | "lightbox">;
  focusedFavoritesGridPreferences: FocusedFavoritesGridPreferences;
  sharedPreferences: SharedPreferences;
  onThemePreview: (theme: Theme | null) => void;
}

type FavoritesSetting =
  | "postListEnabled" | "lightboxMode" | "theme" | "colorScheme" | "glassEnabled"
  | "thumbnailQuality" | "layout" | "tileSize" | "tileHeartVisibility";

export function createFavoritesSettingDescriptors({
  favoritesPreferences, focusedFavoritesGridPreferences, sharedPreferences, onThemePreview
}: FavoritesSettingDescriptorsDependencies): Readonly<Record<FavoritesSetting, SettingDescriptor>> {
  return {
    postListEnabled: {
      kind: "switch", label: "Enhanced Posts Page",
      settingPreference: sharedPreferences.postListEnabled
    },
    lightboxMode: {
      kind: "choice", label: "Gallery", control: "segmented",
      settingPreference: favoritesPreferences.lightbox.mode, members: LIGHTBOX_MODES, labels: pluck(LIGHTBOX_MODE_DEFINITIONS, "label")
    },
    theme: {
      kind: "choice", label: "Theme", control: "dropdown",
      settingPreference: sharedPreferences.theme, members: THEMES, labels: pluck(THEME_DEFINITIONS, "label"), onPreview: onThemePreview
    },
    colorScheme: {
      kind: "choice", label: "Color Scheme", control: "segmented",
      settingPreference: sharedPreferences.colorScheme,
      members: COLOR_SCHEMES, labels: pluck(COLOR_SCHEME_DEFINITIONS, "label"), icons: pluck(COLOR_SCHEME_DEFINITIONS, "icon")
    },
    glassEnabled: {
      kind: "switch", label: "Glass",
      settingPreference: sharedPreferences.glassEnabled
    },
    thumbnailQuality: {
      kind: "choice", label: "Quality", control: "segmented",
      settingPreference: favoritesPreferences.grid.thumbnailQuality, members: THUMBNAIL_QUALITIES, labels: pluck(THUMBNAIL_QUALITY_DEFINITIONS, "label")
    },
    layout: {
      kind: "choice", label: "Layout", control: "segmented",
      settingPreference: focusedFavoritesGridPreferences.layoutSettingPreference,
      members: GRID_LAYOUT_KINDS, labels: pluck(GRID_LAYOUT_KIND_DEFINITIONS, "label"), icons: pluck(GRID_LAYOUT_KIND_DEFINITIONS, "icon")
    },
    tileSize: {
      kind: "slider", label: "Size",
      settingPreference: focusedFavoritesGridPreferences.columnCountSettingPreference, ...FAVORITES_SETTING_RANGES.columnCount, inverted: true,
      disabled: computed(() => focusedFavoritesGridPreferences.layoutSettingPreference.value === "flow")
    },
    tileHeartVisibility: {
      kind: "choice", label: "Heart", control: "segmented",
      settingPreference: favoritesPreferences.grid.tileHeartVisibility,
      members: TILE_HEART_VISIBILITIES, labels: pluck(TILE_HEART_VISIBILITY_DEFINITIONS, "label")
    }
  };
}
