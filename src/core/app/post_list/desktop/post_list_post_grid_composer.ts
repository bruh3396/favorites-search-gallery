import { DEFAULT_PIVOT_TAG_PICKER_CONFIGURATION, pickPivotTags } from "@/core/domain/tag/pivot_tag_picker";
import { PostGridDependencies, composePostGrid } from "@/core/ui/post_grid/post_grid_composer";
import { Readable, computed } from "@/core/utils/reactive/signal";
import { TileThumbnailBindingDependencies, createTileThumbnailBinding } from "@/core/features/thumbnails/tile_thumbnail_binding";
import { ContextMenuItem } from "@/core/ui/components/shared/context_menu/context_menu_item";
import { FavoritesActions } from "@/core/features/favorites/actions/favorites_actions";
import { Media } from "@/core/domain/media/media";
import { MediaResolver } from "@/core/domain/media/media_resolver";
import { Navigator } from "@/core/boundary/ports/navigator/navigator";
import { Post } from "@/core/domain/post/post";
import { PostActions } from "@/core/features/post_actions/post_actions";
import { PostListPreferences } from "@/core/app/post_list/desktop/post_list_preferences";
import { RemotePages } from "@/core/boundary/ports/remote_pages/remote_pages";
import { TagCategoryLibrary } from "@/core/features/tag_categories/tag_category_library";
import { ThumbnailLoader } from "@/core/features/thumbnails/thumbnail_loader";
import { TileHeart } from "@/core/ui/post_grid/tile/tile_heart";
import { h } from "@/core/ui/h/h";
import { prefetchThumbnails } from "@/core/features/thumbnails/thumbnail_prefetcher";
import { readPostAspectRatio } from "@/core/domain/post/post_aspect_ratio_reader";
import { repairScrapedTags } from "@/core/domain/tag/scraped_tag_repairer";

export interface PostListPostGridDependencies extends Pick<
  PostGridDependencies<Post>, "originIndex" | "virtualGridHandle" | "scrollContainer" | "sizeObserver" | "scheduler"
>, Pick<TileThumbnailBindingDependencies, "visibilityObserver" | "remoteMedia" | "paused"> {
  thumbnailLoader: Pick<ThumbnailLoader, "load" | "prefetch">;
  posts: Readable<readonly Post[]>;
  postListGridPreferences: PostListPreferences["grid"];
  pinnedPostIds: Readable<ReadonlySet<string>>;
  mediaResolver: Pick<MediaResolver, "corrected" | "readMedia">;
  favoritesActions: Pick<FavoritesActions, "isFavorited" | "add" | "remove">;
  remotePages: Pick<RemotePages, "postUrl" | "searchUrl">;
  navigator: Pick<Navigator, "open">;
  tagCategoryLibrary: Pick<TagCategoryLibrary, "get">;
  postActions: Pick<PostActions, "openOriginal" | "openPostPage" | "download" | "copyId">;
  openLightbox: (post: Post) => boolean;
  prefetchLightbox: (post: Post) => void;
  cancelLightboxPrefetch: () => void;
}

export function composePostListPostGrid(dependencies: PostListPostGridDependencies): HTMLElement {
  const {
    posts, originIndex, postListGridPreferences, pinnedPostIds, mediaResolver, favoritesActions, remotePages, navigator, tagCategoryLibrary, postActions,
    openLightbox, prefetchLightbox, cancelLightboxPrefetch,
    virtualGridHandle, scrollContainer, sizeObserver, scheduler, visibilityObserver, remoteMedia, thumbnailLoader, paused
  } = dependencies;
  const { thumbnailQuality, columnCount, favoriteIndicator } = postListGridPreferences;
  const { observeActive, resolvePlaceholderUrl, bindThumbnail } = createTileThumbnailBinding({
    visibilityObserver, scrollContainer, remoteMedia, thumbnailLoader, thumbnailQuality, paused
  });
  const readMedia = (post: Post): Media => mediaResolver.readMedia(post.id) ?? post.media;
  const marksFavorited = computed(() => favoriteIndicator.value !== "off");
  const setFavorited = (post: Post) => (favorited: boolean): void => {
    (favorited ? favoritesActions.add(post.id) : favoritesActions.remove(post.id)).catch(console.error);
  };
  return composePostGrid<Post>({
    posts,
    originIndex,
    changed: mediaResolver.corrected,
    pinnedPostIds,
    readMedia,
    readAspectRatio: readPostAspectRatio,
    virtualGridHandle,
    scrollContainer, sizeObserver, scheduler, observeActive, resolvePlaceholderUrl, bindThumbnail,
    prefetch: (prefetchCells, objectFit) => prefetchThumbnails(prefetchCells, { readMedia, objectFit, columnCount, thumbnailQuality, thumbnailLoader }),
    gridSettings: postListGridPreferences,
    readTileFields: post => ({
      actions: [
        h(TileHeart, {
          favorited: computed(() => favoritesActions.isFavorited(post.id)),
          tileHeartVisibility: postListGridPreferences.tileHeartVisibility,
          marksFavorited,
          onFavoritedChange: setFavorited(post)
        })
      ],
      dimmed: computed(() => favoriteIndicator.value === "dimmed" && favoritesActions.isFavorited(post.id)),
      href: remotePages.postUrl(post.id),
      onPlainClick: () => openLightbox(post)
    }),
    hoverIntentDependencies: {
      onRest: post => prefetchLightbox(post),
      onScroll: () => cancelLightboxPrefetch()
    },
    listMenuItems: post => {
      const favorited = favoritesActions.isFavorited(post.id);
      const repairedTags = repairScrapedTags(post.tags, tagCategoryLibrary.get).split(" ").filter(tag => tag !== "");
      const pivotTags = pickPivotTags(repairedTags, DEFAULT_PIVOT_TAG_PICKER_CONFIGURATION, tagCategoryLibrary.get);
      const contextMenuItems = pivotTags.map((tag, index): ContextMenuItem => ({
        label: tag, icon: "search", startsGroup: index === 0,
        onChoose: () => navigator.open(remotePages.searchUrl(tag))
      }));
      return [
        { label: "Open in Gallery", icon: "fullscreen", onChoose: () => openLightbox(post) },
        { label: "Post Page", icon: "fileText", shortcut: "Middle", onChoose: () => postActions.openPostPage(post) },
        { label: "Original File", icon: "image", onChoose: () => postActions.openOriginal(post) },
        { label: "Download", icon: "download", onChoose: () => postActions.download(post) },
        ...contextMenuItems,
        {
          label: favorited ? "Remove Favorite" : "Add Favorite", icon: favorited ? "heartFilled" : "heart", startsGroup: true,
          onChoose: () => setFavorited(post)(!favorited)
        },
        { label: "Copy ID", icon: "copy", onChoose: () => postActions.copyId(post) }
      ];
    }
  });
}
