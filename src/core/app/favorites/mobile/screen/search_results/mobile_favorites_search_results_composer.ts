import { Readable, Signal, computed } from "@/core/utils/reactive/signal";
import { TileThumbnailBindingDependencies, createTileThumbnailBinding } from "@/core/features/thumbnails/tile_thumbnail_binding";
import { Favorite } from "@/core/features/favorites/favorite";
import { FavoriteAspectRatioRecorder } from "@/core/features/favorites/favorite_aspect_ratio_recorder";
import { FavoritesSearch } from "@/core/features/favorites/search/favorites_search";
import { FavoritesService } from "@/core/features/favorites/favorites_service";
import { FavoritesTab } from "@/core/app/favorites/workspace/favorites_tab";
import { Media } from "@/core/domain/media/media";
import { MobileFavoritesPreferences } from "@/core/app/favorites/mobile/mobile_favorites_preferences";
import { MobileFavoritesSearchResults } from "@/core/app/favorites/mobile/screen/search_results/mobile_favorites_search_results";
import { RemotePages } from "@/core/boundary/ports/remote_pages/remote_pages";
import { Scheduler } from "@/core/utils/time/scheduler";
import { SizeObserver } from "@/core/boundary/ports/size_observer/size_observer";
import { SkeletonGrid } from "@/core/ui/post_grid/skeleton_grid";
import { ThumbnailLoader } from "@/core/features/thumbnails/thumbnail_loader";
import { TileHeart } from "@/core/ui/post_grid/tile/tile_heart";
import { VisibilityObserver } from "@/core/boundary/ports/visibility_observer/visibility_observer";
import { composePostGrid } from "@/core/ui/post_grid/post_grid_composer";
import { h } from "@/core/ui/h/h";
import { prefetchThumbnails } from "@/core/features/thumbnails/thumbnail_prefetcher";
import { readFavoriteAspectRatios } from "@/core/features/favorites/favorite_aspect_ratios_reader";

export interface MobileFavoritesSearchResultsDependencies {
  favoritesService: Pick<FavoritesService, "loadState" | "searchable" | "hydrated" | "isFavorited" | "actions">;
  mobileFavoritesPreferences: Pick<MobileFavoritesPreferences, "grid">;
  favoriteAspectRatioRecorder: Pick<FavoriteAspectRatioRecorder, "aspectRatios">;
  visibilityObserver: VisibilityObserver;
  sizeObserver: SizeObserver;
  scheduler: Pick<Scheduler, "requestFrame" | "schedule">;
  thumbnailLoader: Pick<ThumbnailLoader, "load" | "prefetch">;
  paused: Readable<boolean>;
  remoteMedia: TileThumbnailBindingDependencies["remoteMedia"];
  remotePages: Pick<RemotePages, "postUrl">;
  openLightbox: (favoritesSearch: Pick<FavoritesSearch, "matchedFavorites">, favorite: Favorite) => boolean;
}

export function composeMobileFavoritesSearchResults(favoritesTab: FavoritesTab, dependencies: MobileFavoritesSearchResultsDependencies): HTMLElement {
  const {
    favoritesService, mobileFavoritesPreferences, favoriteAspectRatioRecorder, visibilityObserver, sizeObserver, scheduler, thumbnailLoader, paused,
    remoteMedia, remotePages, openLightbox
  } = dependencies;
  const { search: favoritesSearch, virtualGridHandle } = favoritesTab;
  const { layout, columnCount, thumbnailQuality, tileHeartVisibility } = mobileFavoritesPreferences.grid;
  const readMedia = (favorite: Favorite): Media => favorite.media;
  const marksFavorited = new Signal(false);
  return h(MobileFavoritesSearchResults, {
    favoritesService,
    favoritesSearch,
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
        readAspectRatios: readFavoriteAspectRatios,
        virtualGridHandle, scrollContainer, sizeObserver, scheduler, observeActive, resolvePlaceholderUrl, bindThumbnail,
        prefetch: (prefetchCells, objectFit) => prefetchThumbnails(prefetchCells, { readMedia, objectFit, columnCount, thumbnailQuality, thumbnailLoader }),
        gridSettings: mobileFavoritesPreferences.grid,
        readTileFields: favorite => ({
          actions: [
            h(TileHeart, {
              favorited: computed(() => favoritesService.isFavorited(favorite.id)),
              tileHeartVisibility,
              marksFavorited,
              onFavoritedChange: favorited => {
                (favorited ? favoritesService.actions.add(favorite.id) : favoritesService.actions.remove(favorite.id)).catch(console.error);
              }
            })
          ],
          isNew: favorite.isNew,
          href: remotePages.postUrl(favorite.id),
          onPlainClick: () => openLightbox(favoritesSearch, favorite)
        })
      });
    }
  });
}
