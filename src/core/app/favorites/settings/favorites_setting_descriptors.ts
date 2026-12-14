import { COLOR_SCHEMES, ColorScheme } from "@/core/boundary/environment/color_scheme";
import { GRID_LAYOUT_KIND_DEFINITIONS, GridLayoutKind } from "@/core/ui/post_grid/grid_layout_kind";
import { LIGHTBOX_MODES, LIGHTBOX_MODE_DEFINITIONS } from "@/core/features/lightbox/lightbox_mode";
import { THEMES, Theme } from "@/core/ui/theme/theme";
import { THUMBNAIL_QUALITIES, THUMBNAIL_QUALITY_DEFINITIONS } from "@/core/features/thumbnails/thumbnail_quality";
import { TILE_HEART_VISIBILITIES, TILE_HEART_VISIBILITY_DEFINITIONS } from "@/core/ui/post_grid/tile/tile_heart_visibility";
import { AppPreferences } from "@/core/app/shared/storage/app_preferences";
import { COLOR_SCHEME_LABELS } from "@/core/ui/theme/color_scheme_labels";
import { FAVORITES_GRID_LAYOUT_KINDS } from "@/core/app/favorites/settings/favorites_grid_layout_kinds";
import { FAVORITES_SETTING_RANGES } from "@/core/app/favorites/settings/favorites_setting_ranges";
import { FocusedFavoritesGridPreferences } from "@/core/app/favorites/settings/focused_favorites_grid_preferences";
import { Icon } from "@/core/ui/components/shared/icon/icon";
import { SettingDescriptor } from "@/core/ui/settings/setting_descriptor";
import { SharedPreferences } from "@/core/app/shared/storage/shared_preferences";
import { THEME_LABELS } from "@/core/ui/theme/theme_labels";
import { computed } from "@/core/utils/reactive/signal";
import { readLabels } from "@/core/ui/settings/labels_reader";

interface FavoritesSettingDescriptorsDependencies {
  favoritesPreferences: Pick<AppPreferences["favorites"], "grid" | "lightbox">;
  focusedFavoritesGridPreferences: FocusedFavoritesGridPreferences;
  sharedPreferences: SharedPreferences;
  onThemePreview: (theme: Theme | null) => void;
}

type FavoritesSetting =
  | "postListEnabled" | "lightboxMode" | "theme" | "colorScheme" | "glassEnabled"
  | "thumbnailQuality" | "layout" | "tileSize" | "tileHeartVisibility";

const COLOR_SCHEME_ICONS: Readonly<Record<ColorScheme, Icon>> = { light: "sun", dark: "moon" };
const LAYOUT_ICONS: Readonly<Record<GridLayoutKind, Icon>> = {
  row: "layoutRow", square: "layoutSquare", column: "layoutColumn", flow: "layoutFlow"
};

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
      settingPreference: favoritesPreferences.lightbox.mode, members: LIGHTBOX_MODES, labels: readLabels(LIGHTBOX_MODE_DEFINITIONS)
    },
    theme: {
      kind: "choice", label: "Theme", control: "dropdown",
      settingPreference: sharedPreferences.theme, members: THEMES, labels: THEME_LABELS, onPreview: onThemePreview
    },
    colorScheme: {
      kind: "choice", label: "Color Scheme", control: "segmented",
      settingPreference: sharedPreferences.colorScheme, members: COLOR_SCHEMES, labels: COLOR_SCHEME_LABELS, icons: COLOR_SCHEME_ICONS
    },
    glassEnabled: {
      kind: "switch", label: "Glass",
      settingPreference: sharedPreferences.glassEnabled
    },
    thumbnailQuality: {
      kind: "choice", label: "Quality", control: "segmented",
      settingPreference: favoritesPreferences.grid.thumbnailQuality, members: THUMBNAIL_QUALITIES, labels: readLabels(THUMBNAIL_QUALITY_DEFINITIONS)
    },
    layout: {
      kind: "choice", label: "Layout", control: "segmented",
      settingPreference: focusedFavoritesGridPreferences.layoutSettingPreference,
      members: FAVORITES_GRID_LAYOUT_KINDS, labels: readLabels(GRID_LAYOUT_KIND_DEFINITIONS), icons: LAYOUT_ICONS
    },
    tileSize: {
      kind: "slider", label: "Size",
      settingPreference: focusedFavoritesGridPreferences.columnCountSettingPreference, ...FAVORITES_SETTING_RANGES.columnCount, inverted: true,
      disabled: computed(() => focusedFavoritesGridPreferences.layoutSettingPreference.value === "flow")
    },
    tileHeartVisibility: {
      kind: "choice", label: "Heart", control: "segmented",
      settingPreference: favoritesPreferences.grid.tileHeartVisibility, members: TILE_HEART_VISIBILITIES, labels: readLabels(TILE_HEART_VISIBILITY_DEFINITIONS)
    }
  };
}
