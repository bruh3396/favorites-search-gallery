import { PostGridDependencies, composePostGrid } from "@/core/ui/post_grid/post_grid_composer";
import { AppPreferences } from "@/core/app/storage/app_preferences";
import { Favorite } from "@/core/features/favorites/favorite";
import { FavoriteAspectRatioRecorder } from "@/core/features/favorites/search_panel/favorite_aspect_ratio_recorder";
import { FavoritesService } from "@/core/features/favorites/favorites_service";
import { FavoritesTab } from "@/core/features/favorites/workspace/favorites_tab";
import { MobileFavoritesSearchPanel } from "@/core/app/mobile_favorites/mobile_favorites_search_panel";
import { Readable } from "@/core/utils/reactive/signal";
import { RemotePages } from "@/core/boundary/ports/remote_pages/remote_pages";
import { Scheduler } from "@/core/boundary/ports/scheduler/scheduler";
import { SizeObserver } from "@/core/boundary/ports/size_observer/size_observer";
import { SkeletonGrid } from "@/core/ui/post_grid/skeleton_grid";
import { VisibilityObserver } from "@/core/boundary/ports/visibility_observer/visibility_observer";
import { h } from "@/core/ui/h/h";

export interface MobileFavoritesSearchPanelDependencies {
  favoritesService: Pick<FavoritesService, "loadState" | "searchable" | "hydrated">;
  favoritesPreferences: Pick<AppPreferences["favorites"], "grid" | "pagination">;
  favoriteAspectRatioRecorder: Pick<FavoriteAspectRatioRecorder, "aspectRatios">;
  visibilityObserver: VisibilityObserver;
  sizeObserver: SizeObserver;
  scheduler: Pick<Scheduler, "requestFrame" | "schedule">;
  thumbnailLoader: PostGridDependencies<Favorite>["thumbnailLoader"];
  paused: Readable<boolean>;
  remoteMedia: PostGridDependencies<Favorite>["remoteMedia"];
  remotePages: Pick<RemotePages, "postUrl">;
}

export function composeMobileFavoritesSearchPanel(favoritesTab: FavoritesTab, dependencies: MobileFavoritesSearchPanelDependencies): HTMLElement {
  const {
    favoritesService, favoritesPreferences, favoriteAspectRatioRecorder, visibilityObserver, sizeObserver, scheduler, thumbnailLoader, paused, remoteMedia,
    remotePages
  } = dependencies;
  const { session: favoritesSession, virtualGridHandle } = favoritesTab;
  const { layout, columnCount } = favoritesPreferences.grid;
  return h(MobileFavoritesSearchPanel, {
    favoritesService,
    favoritesSession,
    infiniteScroll: favoritesPreferences.pagination.infiniteScroll,
    createSkeleton: scrollContainer => h(SkeletonGrid, {
      aspectRatios: favoriteAspectRatioRecorder.aspectRatios,
      layout,
      columnCount,
      count: favoritesPreferences.pagination.pageSize.peek(),
      scrollContainer, sizeObserver, scheduler
    }),
    createGrid: scrollContainer => composePostGrid<Favorite>({
      posts: favoritesSession.pageFavorites,
      changed: favoritesService.hydrated,
      readMedia: favorite => favorite.media,
      readAspectRatio: favorite => favorite.aspectRatio,
      virtualGridHandle, scrollContainer, sizeObserver, scheduler, visibilityObserver, remoteMedia, thumbnailLoader, paused,
      thumbnailQuality: favoritesPreferences.grid.thumbnailQuality,
      gridSettings: favoritesPreferences.grid,
      readTileFields: favorite => ({
        actions: [],
        isNew: favorite.isNew,
        href: remotePages.postUrl(favorite.id),
        onPlainClick: () => false
      })
    })
  });
}
