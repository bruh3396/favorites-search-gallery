import { GRID_LAYOUT_KIND_DEFINITIONS, GridLayoutKind } from "@/core/ui/post_grid/grid_layout_kind";
import { Readable, Signal, computed } from "@/core/utils/reactive/signal";
import { SettingsList, SettingsListProps } from "@/core/app/favorites/mobile/settings/settings_list";
import { THEMES, THEME_DEFINITIONS } from "@/core/ui/theme/theme";
import { THUMBNAIL_QUALITIES, THUMBNAIL_QUALITY_DEFINITIONS } from "@/core/features/thumbnails/thumbnail_quality";
import { TILE_SIZES, TILE_SIZE_DEFINITIONS, TileSize, readTileSize } from "@/core/app/favorites/mobile/settings/tile_size";
import { BackStack } from "@/core/ui/back_stack/back_stack";
import { BottomSheet } from "@/core/ui/components/mobile/bottom_sheet/bottom_sheet";
import { COLOR_SCHEMES } from "@/core/boundary/environment/color_scheme";
import { COLOR_SCHEME_DEFINITIONS } from "@/core/ui/theme/color_scheme_definitions";
import { ChoicePicker } from "@/core/ui/components/mobile/choice_picker/choice_picker";
import { MobileFavoritesPreferences } from "@/core/app/favorites/mobile/mobile_favorites_preferences";
import { Page } from "@/core/ui/components/mobile/page/page";
import { Scheduler } from "@/core/utils/time/scheduler";
import { SharedPreferences } from "@/core/app/shared/storage/shared_preferences";
import { SwitchedView } from "@/core/ui/components/shared/switched_view/switched_view";
import { h } from "@/core/ui/h/h";
import { pluck } from "@/core/utils/collection/record_utilities";

type MobileFavoritesSetting = "postListEnabled" | "theme" | "colorScheme" | "layout" | "tileSize" | "thumbnailQuality";

type ChoiceSettingDescriptor = Parameters<SettingsListProps<MobileFavoritesSetting>["openChoicePicker"]>[0];

export interface MobileFavoritesSettingsDependencies {
  sharedPreferences: Pick<SharedPreferences, "postListEnabled" | "theme" | "colorScheme">;
  mobileFavoritesPreferences: Pick<MobileFavoritesPreferences, "grid">;
  open: Readable<boolean>;
  backStack: Pick<BackStack, "openLayer" | "back">;
  scheduler: Pick<Scheduler, "requestFrame">;
}

const LAYOUTS: readonly GridLayoutKind[] = ["row", "square", "column"];
const SETTINGS_LAYOUT: SettingsListProps<MobileFavoritesSetting>["settingsLayout"] = [
  { title: "General", settingIds: ["postListEnabled"] },
  { title: "Appearance", settingIds: ["theme", "colorScheme"] },
  { title: "Tiles", settingIds: ["layout", "tileSize", "thumbnailQuality"] }
];

export function composeMobileFavoritesSettings(dependencies: MobileFavoritesSettingsDependencies): HTMLElement {
  const { sharedPreferences, mobileFavoritesPreferences, open, backStack, scheduler } = dependencies;
  const { layout, columnCount, thumbnailQuality } = mobileFavoritesPreferences.grid;
  const choicePickerOpen = new Signal(false);
  const pickedChoiceSettingDescriptor = new Signal<ChoiceSettingDescriptor | null>(null);
  const pickedLabel = computed(() => pickedChoiceSettingDescriptor.value?.label ?? "");
  return h("div", {}, [
    h(Page, { title: "Settings", open, close: () => backStack.back() }, h(SettingsList<MobileFavoritesSetting>, {
      settingsLayout: SETTINGS_LAYOUT,
      settingDescriptors: {
        postListEnabled: { kind: "switch", label: "Enhanced Posts Page", settingPreference: sharedPreferences.postListEnabled },
        theme: { kind: "choice", label: "Theme", settingPreference: sharedPreferences.theme, members: THEMES, labels: pluck(THEME_DEFINITIONS, "label") },
        colorScheme: {
          kind: "choice", label: "Color Scheme", settingPreference: sharedPreferences.colorScheme,
          members: COLOR_SCHEMES, labels: pluck(COLOR_SCHEME_DEFINITIONS, "label")
        },
        layout: { kind: "choice", label: "Layout", settingPreference: layout, members: LAYOUTS, labels: pluck(GRID_LAYOUT_KIND_DEFINITIONS, "label") },
        tileSize: {
          kind: "choice", label: "Tile Size",
          settingPreference: {
            get value(): TileSize {
              return readTileSize(columnCount.value);
            },
            peek: () => readTileSize(columnCount.peek()),
            set: (tileSize: TileSize) => columnCount.set(TILE_SIZE_DEFINITIONS[tileSize].columnCount)
          },
          members: TILE_SIZES, labels: pluck(TILE_SIZE_DEFINITIONS, "label")
        },
        thumbnailQuality: {
          kind: "choice", label: "Quality", settingPreference: thumbnailQuality,
          members: THUMBNAIL_QUALITIES, labels: pluck(THUMBNAIL_QUALITY_DEFINITIONS, "label")
        }
      },
      openChoicePicker: choiceSettingDescriptor => {
        pickedChoiceSettingDescriptor.value = choiceSettingDescriptor;
        backStack.openLayer(choicePickerOpen);
      }
    })),
    h(BottomSheet, {
      label: pickedLabel, title: pickedLabel, material: "solid", open: choicePickerOpen, close: () => backStack.back(), scheduler
    }, h(SwitchedView<ChoiceSettingDescriptor>, {
      value: pickedChoiceSettingDescriptor,
      render: ({ label, members, labels, settingPreference }) => h(ChoicePicker<string>, {
        label,
        controlChoices: members.map(member => ({ value: member, label: labels[member] })),
        value: settingPreference,
        onValueChange: member => {
          settingPreference.set(member);
          backStack.back();
        }
      })
    }))
  ]);
}
