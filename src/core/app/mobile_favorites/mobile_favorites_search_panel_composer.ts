import { TileThumbnailBindingDependencies, createTileThumbnailBinding } from "@/core/features/thumbnails/tile_thumbnail_binding";
import { AppPreferences } from "@/core/app/storage/app_preferences";
import { Favorite } from "@/core/features/favorites/favorite";
import { FavoriteAspectRatioRecorder } from "@/core/app/favorites/search_panel/favorite_aspect_ratio_recorder";
import { FavoritesService } from "@/core/features/favorites/favorites_service";
import { FavoritesTab } from "@/core/app/favorites/workspace/favorites_tab";
import { Media } from "@/core/domain/media/media";
import { MobileFavoritesSearchPanel } from "@/core/app/mobile_favorites/mobile_favorites_search_panel";
import { Readable } from "@/core/utils/reactive/signal";
import { RemotePages } from "@/core/boundary/ports/remote_pages/remote_pages";
import { Scheduler } from "@/core/utils/time/scheduler";
import { SizeObserver } from "@/core/boundary/ports/size_observer/size_observer";
import { SkeletonGrid } from "@/core/ui/post_grid/skeleton_grid";
import { ThumbnailLoader } from "@/core/features/thumbnails/thumbnail_loader";
import { VisibilityObserver } from "@/core/boundary/ports/visibility_observer/visibility_observer";
import { composePostGrid } from "@/core/ui/post_grid/post_grid_composer";
import { h } from "@/core/ui/h/h";
import { prefetchThumbnails } from "@/core/features/thumbnails/thumbnail_prefetcher";

export interface MobileFavoritesSearchPanelDependencies {
  favoritesService: Pick<FavoritesService, "loadState" | "searchable" | "hydrated">;
  mobileFavoritesPreferences: Pick<AppPreferences["mobileFavorites"], "grid">;
  favoriteAspectRatioRecorder: Pick<FavoriteAspectRatioRecorder, "aspectRatios">;
  visibilityObserver: VisibilityObserver;
  sizeObserver: SizeObserver;
  scheduler: Pick<Scheduler, "requestFrame" | "schedule">;
  thumbnailLoader: Pick<ThumbnailLoader, "load" | "prefetch">;
  paused: Readable<boolean>;
  remoteMedia: TileThumbnailBindingDependencies["remoteMedia"];
  remotePages: Pick<RemotePages, "postUrl">;
}

export function composeMobileFavoritesSearchPanel(favoritesTab: FavoritesTab, dependencies: MobileFavoritesSearchPanelDependencies): HTMLElement {
  const {
    favoritesService, mobileFavoritesPreferences, favoriteAspectRatioRecorder, visibilityObserver, sizeObserver, scheduler, thumbnailLoader, paused,
    remoteMedia, remotePages
  } = dependencies;
  const { search: favoritesSearch, virtualGridHandle, virtualGridPager } = favoritesTab;
  const { layout, columnCount, thumbnailQuality } = mobileFavoritesPreferences.grid;
  const readMedia = (favorite: Favorite): Media => favorite.media;
  return h(MobileFavoritesSearchPanel, {
    favoritesService,
    favoritesSearch,
    virtualGridPager,
    createSkeleton: scrollContainer => h(SkeletonGrid, {
      aspectRatios: favoriteAspectRatioRecorder.aspectRatios,
      layout,
      columnCount,
      scrollContainer, sizeObserver, scheduler
    }),
    createGrid: scrollContainer => {
      const { observeActive, resolvePlaceholderUrl, bindThumbnail } = createTileThumbnailBinding({
        visibilityObserver, scrollContainer, remoteMedia, thumbnailLoader, thumbnailQuality, paused
      });
      return composePostGrid<Favorite>({
        posts: favoritesSearch.matchedFavorites,
        changed: favoritesService.hydrated,
        readMedia,
        readAspectRatio: favorite => favorite.aspectRatio,
        virtualGridHandle, scrollContainer, sizeObserver, scheduler, observeActive, resolvePlaceholderUrl, bindThumbnail,
        prefetch: (prefetchCells, objectFit) => prefetchThumbnails(prefetchCells, { readMedia, objectFit, columnCount, thumbnailQuality, thumbnailLoader }),
        gridSettings: mobileFavoritesPreferences.grid,
        readTileFields: favorite => ({
          actions: [],
          isNew: favorite.isNew,
          href: remotePages.postUrl(favorite.id),
          onPlainClick: () => false
        })
      });
    }
  });
}
