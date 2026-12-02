import { AppPreferences } from "@/core/app/storage/app_preferences";
import { Favorite } from "@/core/features/favorites/favorite";
import { FavoritesService } from "@/core/features/favorites/favorites_service";
import { FavoritesTab } from "@/core/app/favorites/workspace/favorites_tab";
import { ImageLoaderService } from "@/core/ui/post_grid/tile/image_loading/image_loader_service";
import { MobileFavoritesSearchPanel } from "@/core/app/mobile_favorites/mobile_favorites_search_panel";
import { PostGrid } from "@/core/ui/post_grid/post_grid";
import { RemotePages } from "@/core/boundary/ports/remote_pages/remote_pages";
import { SizeObserver } from "@/core/boundary/ports/size_observer/size_observer";
import { Tile } from "@/core/ui/post_grid/tile/tile";
import { VisibilityObserver } from "@/core/boundary/ports/visibility_observer/visibility_observer";
import { h } from "@/core/ui/h/h";

export interface MobileFavoritesSearchPanelDependencies {
  favoritesService: Pick<FavoritesService, "hydrated">;
  favoritesPreferences: Pick<AppPreferences["favorites"], "grid" | "pagination">;
  visibilityObserver: VisibilityObserver;
  sizeObserver: SizeObserver;
  imageLoaderService: Pick<ImageLoaderService, "resolvePreviewUrl" | "createLoader" | "oversample">;
  remotePages: Pick<RemotePages, "postUrl">;
}

export function composeMobileFavoritesSearchPanel(favoritesTab: FavoritesTab, dependencies: MobileFavoritesSearchPanelDependencies): HTMLElement {
  const { favoritesService, favoritesPreferences, visibilityObserver, sizeObserver, imageLoaderService, remotePages } = dependencies;
  return h(MobileFavoritesSearchPanel, {
    favoritesSession: favoritesTab.session,
    infiniteScroll: favoritesPreferences.pagination.infiniteScroll,
    createGrid: scrollContainer => h(PostGrid<Favorite>, {
      posts: favoritesTab.session.pageFavorites,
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
