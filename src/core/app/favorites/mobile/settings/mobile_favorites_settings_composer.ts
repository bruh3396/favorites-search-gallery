import { COLOR_SCHEMES, ColorScheme } from "@/core/boundary/environment/color_scheme";
import { GRID_LAYOUT_KIND_DEFINITIONS, GridLayoutKind } from "@/core/ui/post_grid/grid_layout_kind";
import { Readable, Signal, computed } from "@/core/utils/reactive/signal";
import { THEMES, THEME_DEFINITIONS, Theme } from "@/core/ui/theme/theme";
import { THUMBNAIL_QUALITIES, THUMBNAIL_QUALITY_DEFINITIONS, ThumbnailQuality } from "@/core/features/thumbnails/thumbnail_quality";
import { TILE_SIZES, TILE_SIZE_DEFINITIONS, TileSize, readTileSize } from "@/core/app/favorites/mobile/settings/tile_size";
import { BackStack } from "@/core/ui/back_stack/back_stack";
import { BottomSheet } from "@/core/ui/components/mobile/bottom_sheet/bottom_sheet";
import { COLOR_SCHEME_DEFINITIONS } from "@/core/ui/theme/color_scheme_definitions";
import { ChoicePicker } from "@/core/ui/components/mobile/choice_picker/choice_picker";
import { ControlChoice } from "@/core/ui/components/shared/control/control_choice";
import { MobileCycleTile } from "@/core/ui/components/mobile/mobile_cycle_tile/mobile_cycle_tile";
import { MobileFavoritesPreferences } from "@/core/app/favorites/mobile/mobile_favorites_preferences";
import { MobileTileButton } from "@/core/ui/components/mobile/mobile_tile_button/mobile_tile_button";
import { Scheduler } from "@/core/utils/time/scheduler";
import { SharedPreferences } from "@/core/app/shared/storage/shared_preferences";
import { TileGrid } from "@/core/ui/components/mobile/tile_grid/tile_grid";
import { TileHeartVisibility } from "@/core/ui/post_grid/tile/tile_heart_visibility";
import { h } from "@/core/ui/h/h";

export interface MobileFavoritesSettingsDependencies {
  sharedPreferences: Pick<SharedPreferences, "postListEnabled" | "theme" | "colorScheme">;
  mobileFavoritesPreferences: Pick<MobileFavoritesPreferences, "grid">;
  open: Readable<boolean>;
  backStack: Pick<BackStack, "openLayer" | "back">;
  scheduler: Pick<Scheduler, "requestFrame">;
}

const LAYOUTS: readonly GridLayoutKind[] = ["column", "square", "row"];
const TILE_HEART_VISIBILITY_CHOICES: readonly ControlChoice<TileHeartVisibility>[] = [
  { value: "off", label: "Off" },
  { value: "always", label: "On" }
];
const POST_LIST_ENABLED_CHOICES: readonly ControlChoice<boolean>[] = [
  { value: true, label: "Enhanced" },
  { value: false, label: "Site" }
];
const THEME_CHOICES: readonly ControlChoice<Theme>[] = THEMES.map(theme => ({ value: theme, label: THEME_DEFINITIONS[theme].label }));

export function composeMobileFavoritesSettings(dependencies: MobileFavoritesSettingsDependencies): HTMLElement {
  const { sharedPreferences, mobileFavoritesPreferences, open, backStack, scheduler } = dependencies;
  const { layout, columnCount, thumbnailQuality, tileHeartVisibility } = mobileFavoritesPreferences.grid;
  const themePickerOpen = new Signal(false);
  return h("div", {}, [
    h(BottomSheet, { label: "Settings", material: "glass", open, close: () => backStack.back(), scheduler }, h(TileGrid, {}, [
      h(MobileCycleTile<GridLayoutKind>, {
        icon: "layoutColumn", label: "Layout",
        controlChoices: LAYOUTS.map(value => ({ value, label: GRID_LAYOUT_KIND_DEFINITIONS[value].label, icon: GRID_LAYOUT_KIND_DEFINITIONS[value].icon })),
        value: layout, onValueChange: value => layout.set(value)
      }),
      h(MobileCycleTile<TileSize>, {
        icon: "layoutGrid", label: "Tile Size",
        controlChoices: TILE_SIZES.map(value => ({ value, label: TILE_SIZE_DEFINITIONS[value].label })),
        value: computed(() => readTileSize(columnCount.value)),
        onValueChange: value => columnCount.set(TILE_SIZE_DEFINITIONS[value].columnCount)
      }),
      h(MobileCycleTile<ThumbnailQuality>, {
        icon: "signalHigh", label: "Quality",
        controlChoices: THUMBNAIL_QUALITIES.map(value => ({
          value, label: THUMBNAIL_QUALITY_DEFINITIONS[value].label, icon: THUMBNAIL_QUALITY_DEFINITIONS[value].icon
        })),
        value: thumbnailQuality, onValueChange: value => thumbnailQuality.set(value)
      }),
      h(MobileCycleTile<TileHeartVisibility>, {
        icon: "heartPlus", label: "Heart", controlChoices: TILE_HEART_VISIBILITY_CHOICES, offValue: "off",
        value: tileHeartVisibility, onValueChange: value => tileHeartVisibility.set(value)
      }),
      h(MobileTileButton, {
        icon: "star", label: "Theme",
        value: computed(() => THEME_DEFINITIONS[sharedPreferences.theme.value].label),
        lit: new Signal(false),
        onClick: () => backStack.openLayer(themePickerOpen)
      }),
      h(MobileCycleTile<ColorScheme>, {
        icon: "moon", label: "Color Scheme",
        controlChoices: COLOR_SCHEMES.map(value => ({ value, label: COLOR_SCHEME_DEFINITIONS[value].label, icon: COLOR_SCHEME_DEFINITIONS[value].icon })),
        value: sharedPreferences.colorScheme, onValueChange: value => sharedPreferences.colorScheme.set(value)
      }),
      h(MobileCycleTile<boolean>, {
        icon: "image", label: "Posts Page", controlChoices: POST_LIST_ENABLED_CHOICES, offValue: false,
        value: sharedPreferences.postListEnabled, onValueChange: value => sharedPreferences.postListEnabled.set(value)
      })
    ])),
    h(BottomSheet, {
      label: "Theme", title: "Theme", material: "solid", open: themePickerOpen, close: () => backStack.back(), scheduler
    }, h(ChoicePicker<Theme>, {
      label: "Theme",
      controlChoices: THEME_CHOICES,
      value: sharedPreferences.theme,
      onValueChange: value => {
        sharedPreferences.theme.set(value);
        backStack.back();
      }
    }))
  ]);
}
