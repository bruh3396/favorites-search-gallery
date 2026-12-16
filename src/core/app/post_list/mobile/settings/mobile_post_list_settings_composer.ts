import { FAVORITE_INDICATORS, FAVORITE_INDICATOR_DEFINITIONS, FavoriteIndicator } from "@/core/ui/post_grid/tile/favorite_indicator";
import { GRID_LAYOUT_KIND_DEFINITIONS, GridLayoutKind } from "@/core/ui/post_grid/grid_layout_kind";
import { Readable, Signal, computed } from "@/core/utils/reactive/signal";
import { THUMBNAIL_QUALITIES, THUMBNAIL_QUALITY_DEFINITIONS, ThumbnailQuality } from "@/core/features/thumbnails/thumbnail_quality";
import { TILE_SIZES, TILE_SIZE_DEFINITIONS, TileSize, readTileSize } from "@/core/app/shared/tile_size";
import { ApiConnection } from "@/core/features/api_connection/api_connection";
import { BackStack } from "@/core/ui/back_stack/back_stack";
import { BottomSheet } from "@/core/ui/components/mobile/bottom_sheet/bottom_sheet";
import { ControlChoice } from "@/core/ui/components/shared/control/control_choice";
import { MobileCycleTile } from "@/core/ui/components/mobile/mobile_cycle_tile/mobile_cycle_tile";
import { MobilePostListApiTile } from "@/core/app/post_list/mobile/settings/mobile_post_list_api_tile";
import { MobilePostListApiView } from "@/core/app/post_list/mobile/settings/mobile_post_list_api_view";
import { MobilePostListPreferences } from "@/core/app/post_list/mobile/mobile_post_list_preferences";
import { RemotePages } from "@/core/boundary/ports/remote_pages/remote_pages";
import { Scheduler } from "@/core/utils/time/scheduler";
import { TileGrid } from "@/core/ui/components/mobile/tile_grid/tile_grid";
import { TileHeartVisibility } from "@/core/ui/post_grid/tile/tile_heart_visibility";
import { h } from "@/core/ui/h/h";

export interface MobilePostListSettingsDependencies {
  mobilePostListPreferences: Pick<MobilePostListPreferences, "grid">;
  apiConnection: Pick<ApiConnection, "status" | "connect" | "connectAutomatically" | "disconnect">;
  remotePages: Pick<RemotePages, "accountOptionsUrl">;
  open: Readable<boolean>;
  backStack: Pick<BackStack, "openLayer" | "back">;
  scheduler: Pick<Scheduler, "requestFrame">;
}

const LAYOUTS: readonly GridLayoutKind[] = ["column", "square", "row"];
const TILE_HEART_VISIBILITY_CHOICES: readonly ControlChoice<TileHeartVisibility>[] = [
  { value: "off", label: "Off" },
  { value: "always", label: "On" }
];

export function composeMobilePostListSettings(dependencies: MobilePostListSettingsDependencies): HTMLElement {
  const { mobilePostListPreferences, apiConnection, remotePages, open, backStack, scheduler } = dependencies;
  const { layout, columnCount, thumbnailQuality, tileHeartVisibility, favoriteIndicator } = mobilePostListPreferences.grid;
  const apiViewOpen = new Signal(false);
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
      h(MobileCycleTile<FavoriteIndicator>, {
        icon: "heartFilled", label: "Favorites",
        controlChoices: FAVORITE_INDICATORS.map(value => ({ value, label: FAVORITE_INDICATOR_DEFINITIONS[value].label })), offValue: "off",
        value: favoriteIndicator, onValueChange: value => favoriteIndicator.set(value)
      }),
      h(MobileCycleTile<TileHeartVisibility>, {
        icon: "heartPlus", label: "Heart", controlChoices: TILE_HEART_VISIBILITY_CHOICES, offValue: "off",
        value: tileHeartVisibility, onValueChange: value => tileHeartVisibility.set(value)
      }),
      h(MobilePostListApiTile, { status: apiConnection.status, openApiView: () => backStack.openLayer(apiViewOpen) })
    ])),
    h(BottomSheet, {
      label: "API", title: "API", material: "solid", open: apiViewOpen, close: () => backStack.back(), scheduler
    }, h(MobilePostListApiView, {
      status: apiConnection.status,
      accountOptionsUrl: remotePages.accountOptionsUrl(),
      connect: pastedText => {
        apiConnection.connect(pastedText).catch(console.error);
      },
      connectAutomatically: () => {
        apiConnection.connectAutomatically().catch(console.error);
      },
      disconnect: () => apiConnection.disconnect()
    }))
  ]);
}
