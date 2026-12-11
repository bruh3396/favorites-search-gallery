import { COLOR_SCHEMES, ColorScheme } from "@/core/boundary/environment/color_scheme";
import { LIGHTBOX_MODES, LIGHTBOX_MODE_DEFINITIONS } from "@/core/features/lightbox/lightbox_mode";
import { THEMES, Theme } from "@/core/ui/theme/theme";
import { THUMBNAIL_QUALITIES, THUMBNAIL_QUALITY_DEFINITIONS } from "@/core/features/thumbnails/thumbnail_quality";
import { TILE_HEART_VISIBILITIES, TILE_HEART_VISIBILITY_DEFINITIONS } from "@/core/ui/post_grid/tile/tile_heart_visibility";
import { AppPreferences } from "@/core/app/storage/app_preferences";
import { FAVORITES_GRID_LAYOUT_KINDS } from "@/core/app/favorites/settings/favorites_grid_layout_kinds";
import { FAVORITES_SETTING_RANGES } from "@/core/app/favorites/settings/favorites_setting_ranges";
import { FocusedFavoritesGridPreferences } from "@/core/app/favorites/settings/focused_favorites_grid_preferences";
import { GridLayoutKind } from "@/core/ui/post_grid/grid_layout_kind";
import { Icon } from "@/core/ui/components/icon/icon";
import { SettingDescriptor } from "@/core/ui/settings/setting_descriptor";
import { SharedPreferences } from "@/core/app/storage/shared_preferences";
import { computed } from "@/core/utils/reactive/signal";

interface FavoritesSettingDescriptorsDependencies {
  favoritesPreferences: Pick<AppPreferences["favorites"], "grid" | "lightbox" | "nativeHeaderVisible">;
  focusedFavoritesGridPreferences: FocusedFavoritesGridPreferences;
  sharedPreferences: SharedPreferences;
  onThemePreview: (theme: Theme | null) => void;
}

type FavoritesSetting =
  | "postListEnabled" | "lightboxMode" | "theme" | "colorScheme" | "nativeHeaderVisible"
  | "thumbnailQuality" | "layout" | "tileSize" | "tileHeartVisibility";

const COLOR_SCHEME_LABELS: Readonly<Record<ColorScheme, string>> = { light: "Light", dark: "Dark" };
const COLOR_SCHEME_ICONS: Readonly<Record<ColorScheme, Icon>> = { light: "sun", dark: "moon" };
const THEME_LABELS: Readonly<Record<Theme, string>> = {
  native: "Rule34", cherry: "Cherry", cirrus: "Cirrus", dusk: "Dusk", ember: "Ember", forest: "Forest",
  frost: "Frost", ink: "Ink", parchment: "Parchment", slate: "Slate", venom: "Venom", zeal: "Zeal"
};
const LAYOUT_LABELS: Readonly<Record<GridLayoutKind, string>> = { row: "Row", square: "Square", column: "Column", flow: "Native" };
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
      settingPreference: sharedPreferences.theme, members: THEMES, labels: THEME_LABELS, onPreview: onThemePreview,
      switchSettingDescriptors: [{ kind: "switch", label: "Glass", settingPreference: sharedPreferences.glassEnabled }]
    },
    colorScheme: {
      kind: "choice", label: "Color Scheme", control: "segmented",
      settingPreference: sharedPreferences.colorScheme, members: COLOR_SCHEMES, labels: COLOR_SCHEME_LABELS, icons: COLOR_SCHEME_ICONS
    },
    nativeHeaderVisible: {
      kind: "switch", label: "Site Header",
      settingPreference: favoritesPreferences.nativeHeaderVisible
    },
    thumbnailQuality: {
      kind: "choice", label: "Quality", control: "segmented",
      settingPreference: favoritesPreferences.grid.thumbnailQuality, members: THUMBNAIL_QUALITIES, labels: readLabels(THUMBNAIL_QUALITY_DEFINITIONS)
    },
    layout: {
      kind: "choice", label: "Layout", control: "segmented",
      settingPreference: focusedFavoritesGridPreferences.layoutSettingPreference,
      members: FAVORITES_GRID_LAYOUT_KINDS, labels: LAYOUT_LABELS, icons: LAYOUT_ICONS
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

function readLabels<M extends string>(definitions: Readonly<Record<M, { readonly label: string }>>): Readonly<Record<M, string>> {
  return Object.fromEntries(Object.entries<{ readonly label: string }>(definitions).map(([member, { label }]) => [member, label])) as Record<M, string>;
}
