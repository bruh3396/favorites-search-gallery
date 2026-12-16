import { PostGridDependencies, composePostGrid } from "@/core/ui/post_grid/post_grid_composer";
import { TileThumbnailBindingDependencies, createTileThumbnailBinding } from "@/core/features/thumbnails/tile_thumbnail_binding";
import { FavoritesActions } from "@/core/features/favorites/actions/favorites_actions";
import { Media } from "@/core/domain/media/media";
import { MediaResolver } from "@/core/domain/media/media_resolver";
import { MobilePostListPreferences } from "@/core/app/post_list/mobile/mobile_post_list_preferences";
import { MobilePostListResults } from "@/core/app/post_list/mobile/screen/mobile_post_list_results";
import { Post } from "@/core/domain/post/post";
import { PostListFeed } from "@/core/app/post_list/feed/post_list_feed";
import { RemotePages } from "@/core/boundary/ports/remote_pages/remote_pages";
import { ThumbnailLoader } from "@/core/features/thumbnails/thumbnail_loader";
import { TileHeart } from "@/core/ui/post_grid/tile/tile_heart";
import { computed } from "@/core/utils/reactive/signal";
import { h } from "@/core/ui/h/h";
import { prefetchThumbnails } from "@/core/features/thumbnails/thumbnail_prefetcher";
import { readPostAspectRatio } from "@/core/domain/post/post_aspect_ratio_reader";

export interface MobilePostListResultsDependencies extends Pick<
  PostGridDependencies<Post>, "virtualGridHandle" | "pinnedPostIds" | "sizeObserver" | "scheduler"
>, Pick<TileThumbnailBindingDependencies, "visibilityObserver" | "remoteMedia" | "paused"> {
  postListFeed: Pick<PostListFeed, "posts" | "originIndex" | "hasPagesBefore" | "reachedEnd">;
  mobilePostListPreferences: Pick<MobilePostListPreferences, "grid">;
  thumbnailLoader: Pick<ThumbnailLoader, "load" | "prefetch">;
  mediaResolver: Pick<MediaResolver, "corrected" | "readMedia">;
  favoritesActions: Pick<FavoritesActions, "isFavorited" | "add" | "remove">;
  remotePages: Pick<RemotePages, "postUrl">;
  openLightbox: (post: Post) => boolean;
}

export function composeMobilePostListResults(dependencies: MobilePostListResultsDependencies): HTMLElement {
  const {
    postListFeed, mobilePostListPreferences, pinnedPostIds, mediaResolver, favoritesActions, remotePages, openLightbox,
    virtualGridHandle, sizeObserver, scheduler, visibilityObserver, remoteMedia, thumbnailLoader, paused
  } = dependencies;
  const { grid } = mobilePostListPreferences;
  const { thumbnailQuality, columnCount, favoriteIndicator, tileHeartVisibility } = grid;
  const readMedia = (post: Post): Media => mediaResolver.readMedia(post.id) ?? post.media;
  const marksFavorited = computed(() => favoriteIndicator.value !== "off");
  return h(MobilePostListResults, {
    startStatus: computed(() => (postListFeed.hasPagesBefore.value ? "loading" : "start")),
    endStatus: computed(() => {
      if (!postListFeed.reachedEnd.value) {
        return "loading";
      }
      return postListFeed.posts.value.length === 0 ? "empty" : "end";
    }),
    createGrid: scrollContainer => {
      const { observeActive, resolvePlaceholderUrl, bindThumbnail } = createTileThumbnailBinding({
        visibilityObserver, scrollContainer, remoteMedia, thumbnailLoader, thumbnailQuality, paused
      });
      return composePostGrid<Post>({
        posts: postListFeed.posts,
        originIndex: postListFeed.originIndex,
        changed: mediaResolver.corrected,
        pinnedPostIds,
        readMedia,
        readAspectRatio: readPostAspectRatio,
        virtualGridHandle, scrollContainer, sizeObserver, scheduler, observeActive, resolvePlaceholderUrl, bindThumbnail,
        prefetch: (prefetchCells, objectFit) => prefetchThumbnails(prefetchCells, { readMedia, objectFit, columnCount, thumbnailQuality, thumbnailLoader }),
        gridSettings: grid,
        readTileFields: post => ({
          actions: [
            h(TileHeart, {
              favorited: computed(() => favoritesActions.isFavorited(post.id)),
              tileHeartVisibility,
              marksFavorited,
              onFavoritedChange: favorited => {
                (favorited ? favoritesActions.add(post.id) : favoritesActions.remove(post.id)).catch(console.error);
              }
            })
          ],
          dimmed: computed(() => favoriteIndicator.value === "dimmed" && favoritesActions.isFavorited(post.id)),
          href: remotePages.postUrl(post.id),
          onPlainClick: () => openLightbox(post)
        })
      });
    }
  });
}
