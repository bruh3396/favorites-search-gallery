import { FavoritePivotTagPickerConfiguration, pickFavoritePivotTags } from "@/core/app/favorites/search_panel/favorite_pivot_tag_picker";
import { PostGridDependencies, composePostGrid } from "@/core/ui/post_grid/post_grid_composer";
import { Readable, computed } from "@/core/utils/reactive/signal";
import { TileThumbnailBindingDependencies, createTileThumbnailBinding } from "@/core/features/thumbnails/tile_thumbnail_binding";
import { AppPreferences } from "@/core/app/storage/app_preferences";
import { ContextMenuItem } from "@/core/ui/components/context_menu/context_menu_item";
import { Emitter } from "@/core/utils/reactive/emitter";
import { Favorite } from "@/core/features/favorites/favorite";
import { FavoritesSearch } from "@/core/features/favorites/search/favorites_search";
import { FavoritesService } from "@/core/features/favorites/favorites_service";
import { Media } from "@/core/domain/media/media";
import { MediaItem } from "@/core/domain/media/media_item";
import { MediaResolver } from "@/core/domain/media/media_resolver";
import { PostActions } from "@/core/features/post_actions/post_actions";
import { RemotePages } from "@/core/boundary/ports/remote_pages/remote_pages";
import { TagCategoryLibrary } from "@/core/features/tag_categories/tag_category_library";
import { ThumbnailLoader } from "@/core/features/thumbnails/thumbnail_loader";
import { TileHeart } from "@/core/ui/post_grid/tile/tile_heart";
import { h } from "@/core/ui/h/h";
import { mergeOccurrences } from "@/core/utils/reactive/occurrence_merger";
import { prefetchThumbnails } from "@/core/features/thumbnails/thumbnail_prefetcher";

const FAVORITE_PIVOT_TAG_PICKER_CONFIGURATION: FavoritePivotTagPickerConfiguration = {
  tagCategories: ["artist", "character", "copyright"],
  maxTagCountPerCategory: 3
};

export interface FavoritesPostGridDependencies extends Pick<
  PostGridDependencies<Favorite>, "virtualGridHandle" | "scrollContainer" | "sizeObserver" | "scheduler"
>, Pick<TileThumbnailBindingDependencies, "visibilityObserver" | "remoteMedia" | "paused"> {
  thumbnailLoader: Pick<ThumbnailLoader, "load" | "prefetch">;
  favoritesSearch: Pick<FavoritesSearch, "matchedFavorites">;
  favoritesService: Pick<FavoritesService, "hydrated" | "isFavorited" | "actions" | "countFavoritesWithTag">;
  favoritesGridPreferences: AppPreferences["favorites"]["grid"];
  pinnedPostIds: Readable<ReadonlySet<string>>;
  mediaResolver: Pick<MediaResolver, "corrected" | "readMedia">;
  remotePages: Pick<RemotePages, "postUrl">;
  tagCategoryLibrary: Pick<TagCategoryLibrary, "get">;
  postActions: Pick<PostActions, "openOriginal" | "openPostPage" | "download" | "copyId">;
  openLightbox: (favorite: Favorite) => boolean;
  prefetchLightbox: (favorite: Favorite) => void;
  cancelLightboxPrefetch: () => void;
  searchInMatchingTab: (query: string) => void;
  appendToSearch: Pick<Emitter<string>, "emit">;
}

export function composeFavoritesPostGrid(dependencies: FavoritesPostGridDependencies): HTMLElement {
  const {
    favoritesSearch, favoritesService, favoritesGridPreferences, pinnedPostIds, mediaResolver, remotePages, tagCategoryLibrary, postActions,
    openLightbox, prefetchLightbox, cancelLightboxPrefetch, searchInMatchingTab, appendToSearch,
    virtualGridHandle, scrollContainer, sizeObserver, scheduler, visibilityObserver, remoteMedia, thumbnailLoader, paused
  } = dependencies;
  const { thumbnailQuality, columnCount } = favoritesGridPreferences;
  const { observeActive, resolvePlaceholderUrl, bindThumbnail } = createTileThumbnailBinding({
    visibilityObserver, scrollContainer, remoteMedia, thumbnailLoader, thumbnailQuality, paused
  });
  const readMedia = (favorite: Favorite): Media => mediaResolver.readMedia(favorite.id) ?? favorite.media;
  return composePostGrid<Favorite>({
    posts: favoritesSearch.matchedFavorites,
    changed: mergeOccurrences<MediaItem>(favoritesService.hydrated, mediaResolver.corrected),
    pinnedPostIds,
    readMedia,
    readAspectRatio: favorite => favorite.aspectRatio,
    virtualGridHandle,
    scrollContainer, sizeObserver, scheduler, observeActive, resolvePlaceholderUrl, bindThumbnail,
    prefetch: (prefetchCells, objectFit) => prefetchThumbnails(prefetchCells, { readMedia, objectFit, columnCount, thumbnailQuality, thumbnailLoader }),
    gridSettings: favoritesGridPreferences,
    readTileFields: favorite => ({
      actions: [
        h(TileHeart, {
          favorited: computed(() => favoritesService.isFavorited(favorite.id)),
          tileHeartVisibility: favoritesGridPreferences.tileHeartVisibility,
          marksFavorited: false,
          onFavoritedChange: favorited => {
            (favorited ? favoritesService.actions.add(favorite.id) : favoritesService.actions.remove(favorite.id)).catch(console.error);
          }
        })
      ],
      isNew: favorite.isNew,
      href: remotePages.postUrl(favorite.id),
      onPlainClick: () => openLightbox(favorite),
      onCtrlClick: () => postActions.openOriginal(favorite)
    }),
    hoverIntentDependencies: {
      onRest: favorite => prefetchLightbox(favorite),
      onScroll: () => cancelLightboxPrefetch()
    },
    listMenuItems: favorite => {
      const pivotTags = pickFavoritePivotTags(favorite, FAVORITE_PIVOT_TAG_PICKER_CONFIGURATION, {
        tagCategoryLookup: tagCategoryLibrary.get,
        countFavoritesWithTag: tag => favoritesService.countFavoritesWithTag(tag)
      });
      const contextMenuItems = pivotTags.map((tag, index): ContextMenuItem => ({
        label: tag, icon: "search", count: favoritesService.countFavoritesWithTag(tag), startsGroup: index === 0,
        onChoose: () => searchInMatchingTab(tag)
      }));
      return [
        { label: "Open in Gallery", icon: "fullscreen", onChoose: () => openLightbox(favorite) },
        { label: "Post Page", icon: "fileText", shortcut: "Middle", onChoose: () => postActions.openPostPage(favorite) },
        { label: "Original File", icon: "image", onChoose: () => postActions.openOriginal(favorite) },
        { label: "Download", icon: "download", onChoose: () => postActions.download(favorite) },
        ...contextMenuItems,
        { label: "Exclude", icon: "subtract", startsGroup: true, onChoose: () => appendToSearch.emit(`-id:${favorite.id}`) },
        { label: "Copy ID", icon: "copy", onChoose: () => postActions.copyId(favorite) }
      ];
    }
  });
}
