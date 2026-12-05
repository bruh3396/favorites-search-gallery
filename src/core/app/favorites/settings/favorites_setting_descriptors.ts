import { COLOR_SCHEMES, ColorScheme } from "@/core/boundary/environment/color_scheme";
import { LIGHTBOX_MODES, LightboxMode } from "@/core/features/lightbox/lightbox_mode";
import { THEMES, Theme } from "@/core/ui/theme/theme";
import { THUMBNAIL_QUALITIES, ThumbnailQuality } from "@/core/features/thumbnails/thumbnail_quality";
import { TILE_HEART_VISIBILITIES, TileHeartVisibility } from "@/core/ui/post_grid/tile/tile_heart_visibility";
import { AppPreferences } from "@/core/app/storage/app_preferences";
import { FAVORITES_GRID_LAYOUT_KINDS } from "@/core/app/favorites/settings/favorites_grid_layout_kinds";
import { FAVORITES_SETTING_RANGES } from "@/core/app/favorites/settings/favorites_setting_ranges";
import { GridLayoutKind } from "@/core/ui/post_grid/grid_layout_kind";
import { Icon } from "@/core/ui/components/icon/icon";
import { Scheduler } from "@/core/boundary/ports/scheduler/scheduler";
import { SettingDescriptor } from "@/core/ui/settings/setting_descriptor";
import { SharedPreferences } from "@/core/app/storage/shared_preferences";
import { computed } from "@/core/utils/reactive/signal";

interface FavoritesSettingDescriptorsDependencies {
  favoritesPreferences: Pick<AppPreferences["favorites"], "grid" | "lightbox" | "nativeHeaderVisible" | "pagination">;
  sharedPreferences: SharedPreferences;
  onThemePreview: (theme: Theme | null) => void;
  scheduler: Pick<Scheduler, "schedule">;
}

type FavoritesSetting =
  | "postListEnabled" | "lightboxMode" | "theme" | "colorScheme" | "nativeHeaderVisible"
  | "thumbnailQuality" | "layout" | "tileSize" | "tileHeartVisibility" | "pageSize" | "infiniteScroll";

const COLOR_SCHEME_LABELS: Readonly<Record<ColorScheme, string>> = { light: "Light", dark: "Dark" };
const COLOR_SCHEME_ICONS: Readonly<Record<ColorScheme, Icon>> = { light: "sun", dark: "moon" };
const THEME_LABELS: Readonly<Record<Theme, string>> = {
  rule34: "Rule34", cherry: "Cherry", cirrus: "Cirrus", dusk: "Dusk", ember: "Ember", forest: "Forest",
  frost: "Frost", ink: "Ink", parchment: "Parchment", slate: "Slate", venom: "Venom", zeal: "Zeal"
};
const LIGHTBOX_MODE_LABELS: Readonly<Record<LightboxMode, string>> = { off: "Off", simple: "Simple", full: "Full" };
const THUMBNAIL_QUALITY_LABELS: Readonly<Record<ThumbnailQuality, string>> = { low: "Low", medium: "Medium", high: "High" };
const TILE_HEART_VISIBILITY_LABELS: Readonly<Record<TileHeartVisibility, string>> = { off: "Off", hover: "Hover", always: "Always" };
const LAYOUT_LABELS: Readonly<Record<GridLayoutKind, string>> = { row: "Row", square: "Square", grid: "Grid", column: "Column", native: "Native" };
const LAYOUT_ICONS: Readonly<Record<GridLayoutKind, Icon>> = {
  row: "layoutRow", square: "layoutSquare", grid: "layoutGrid", column: "layoutColumn", native: "layoutNative"
};

export function createFavoritesSettingDescriptors({
  favoritesPreferences, sharedPreferences, onThemePreview, scheduler
}: FavoritesSettingDescriptorsDependencies): Readonly<Record<FavoritesSetting, SettingDescriptor>> {
  return {
    postListEnabled: {
      kind: "switch", label: "Enhanced Posts Page",
      settingPreference: sharedPreferences.postListEnabled
    },
    lightboxMode: {
      kind: "choice", label: "Gallery", control: "segmented",
      settingPreference: favoritesPreferences.lightbox.mode, members: LIGHTBOX_MODES, labels: LIGHTBOX_MODE_LABELS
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
      settingPreference: favoritesPreferences.grid.thumbnailQuality, members: THUMBNAIL_QUALITIES, labels: THUMBNAIL_QUALITY_LABELS
    },
    layout: {
      kind: "choice", label: "Layout", control: "segmented",
      settingPreference: favoritesPreferences.grid.layout, members: FAVORITES_GRID_LAYOUT_KINDS, labels: LAYOUT_LABELS, icons: LAYOUT_ICONS
    },
    tileSize: {
      kind: "slider", label: "Size",
      settingPreference: favoritesPreferences.grid.columnCount, ...FAVORITES_SETTING_RANGES.columnCount, inverted: true,
      disabled: computed(() => favoritesPreferences.grid.layout.value === "native")
    },
    tileHeartVisibility: {
      kind: "choice", label: "Heart", control: "segmented",
      settingPreference: favoritesPreferences.grid.tileHeartVisibility, members: TILE_HEART_VISIBILITIES, labels: TILE_HEART_VISIBILITY_LABELS
    },
    pageSize: {
      kind: "number", label: "Page Size",
      settingPreference: favoritesPreferences.pagination.pageSize, ...FAVORITES_SETTING_RANGES.pageSize, scheduler,
      disabled: favoritesPreferences.pagination.infiniteScroll
    },
    infiniteScroll: {
      kind: "switch", label: "Infinite Scroll",
      settingPreference: favoritesPreferences.pagination.infiniteScroll
    }
  };
}
