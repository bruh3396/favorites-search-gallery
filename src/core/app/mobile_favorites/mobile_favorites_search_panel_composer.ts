import { AppPreferences } from "@/core/app/storage/app_preferences";
import { Favorite } from "@/core/features/favorites/favorite";
import { FavoriteSizeRecorder } from "@/core/features/favorites/search_panel/favorite_size_recorder";
import { FavoritesService } from "@/core/features/favorites/favorites_service";
import { FavoritesTab } from "@/core/features/favorites/workspace/favorites_tab";
import { ImageLoaderService } from "@/core/ui/post_grid/tile/image_loading/image_loader_service";
import { MobileFavoritesSearchPanel } from "@/core/app/mobile_favorites/mobile_favorites_search_panel";
import { PostGrid } from "@/core/ui/post_grid/post_grid";
import { RemotePages } from "@/core/boundary/ports/remote_pages/remote_pages";
import { SizeObserver } from "@/core/boundary/ports/size_observer/size_observer";
import { SkeletonGrid } from "@/core/ui/post_grid/skeleton_grid";
import { Tile } from "@/core/ui/post_grid/tile/tile";
import { VisibilityObserver } from "@/core/boundary/ports/visibility_observer/visibility_observer";
import { h } from "@/core/ui/h/h";

export interface MobileFavoritesSearchPanelDependencies {
  favoritesService: Pick<FavoritesService, "loadState" | "searchable" | "hydrated">;
  favoritesPreferences: Pick<AppPreferences["favorites"], "grid" | "pagination">;
  favoriteSizeRecorder: Pick<FavoriteSizeRecorder, "sizes">;
  visibilityObserver: VisibilityObserver;
  sizeObserver: SizeObserver;
  imageLoaderService: Pick<ImageLoaderService, "resolvePreviewUrl" | "createLoader" | "oversample">;
  remotePages: Pick<RemotePages, "postUrl">;
}

export function composeMobileFavoritesSearchPanel(favoritesTab: FavoritesTab, dependencies: MobileFavoritesSearchPanelDependencies): HTMLElement {
  const { favoritesService, favoritesPreferences, favoriteSizeRecorder, visibilityObserver, sizeObserver, imageLoaderService, remotePages } = dependencies;
  const { session: favoritesSession } = favoritesTab;
  return h(MobileFavoritesSearchPanel, {
    favoritesService,
    favoritesSession,
    infiniteScroll: favoritesPreferences.pagination.infiniteScroll,
    skeleton: h(SkeletonGrid, {
      sizes: favoriteSizeRecorder.sizes,
      layout: favoritesPreferences.grid.layout,
      columnCount: favoritesPreferences.grid.columnCount,
      count: favoritesPreferences.pagination.pageSize.peek()
    }),
    createGrid: scrollContainer => h(PostGrid<Favorite>, {
      posts: favoritesSession.pageFavorites,
      changed: favoritesService.hydrated,
      tileLocator: favoritesTab.tileLocator,
      settings: favoritesPreferences.grid,
      sizeObserver,
      createTile: (favorite, sizing) => h(Tile, {
        mediaItem: favorite,
        size: { width: favorite.getMetric("width"), height: favorite.getMetric("height") },
        sizing,
        actions: [],
        isNew: favorite.isNew,
        visibilityObserver, scrollContainer, imageLoaderService,
        href: remotePages.postUrl(favorite.id),
        onPlainClick: () => false
      })
    })
  });
}
