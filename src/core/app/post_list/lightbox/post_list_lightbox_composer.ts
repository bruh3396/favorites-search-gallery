import { Lightbox, LightboxDependencies, createLightbox } from "@/core/features/lightbox/lightbox";
import { AppPreferences } from "@/core/app/shared/storage/app_preferences";
import { FavoritesActions } from "@/core/features/favorites/actions/favorites_actions";
import { Navigator } from "@/core/boundary/ports/navigator/navigator";
import { Post } from "@/core/domain/post/post";
import { PostListLightboxTags } from "@/core/app/post_list/lightbox/post_list_lightbox_tags";
import { RemotePages } from "@/core/boundary/ports/remote_pages/remote_pages";
import { TagCategoryLibrary } from "@/core/features/tag_categories/tag_category_library";
import { announceFavoriteAdd } from "@/core/features/favorites/actions/favorite_add_announcer";
import { computed } from "@/core/utils/reactive/signal";
import { h } from "@/core/ui/h/h";

export interface PostListLightboxDependencies {
  scheduler: LightboxDependencies<Post>["scheduler"];
  sizeObserver: LightboxDependencies<Post>["sizeObserver"];
  viewport: LightboxDependencies<Post>["viewport"];
  remoteMedia: LightboxDependencies<Post>["remoteMedia"];
  mediaResolver: LightboxDependencies<Post>["mediaResolver"];
  lightboxActions: LightboxDependencies<Post>["actions"];
  lightboxKeyBindings: LightboxDependencies<Post>["lightboxKeyBindings"];
  locateItem: LightboxDependencies<Post>["locateItem"];
  postListPreferences: Pick<AppPreferences["postList"], "lightbox">;
  favoritesActions: Pick<FavoritesActions, "add" | "isFavorited">;
  tagCategoryLibrary: Pick<TagCategoryLibrary, "loaded" | "get" | "fetchMissing">;
  navigator: Pick<Navigator, "open">;
  remotePages: Pick<RemotePages, "searchUrl" | "wikiUrl">;
  copyText: (text: string, message: string) => void;
  announce: (message: string) => void;
}

export function composePostListLightbox(dependencies: PostListLightboxDependencies): Lightbox<Post> {
  const {
    scheduler, sizeObserver, viewport, remoteMedia, mediaResolver, lightboxActions, lightboxKeyBindings, locateItem, postListPreferences, favoritesActions,
    tagCategoryLibrary, navigator, remotePages, copyText, announce
  } = dependencies;
  return createLightbox<Post>({
    scheduler, sizeObserver, viewport, remoteMedia, mediaResolver, actions: lightboxActions, lightboxKeyBindings, locateItem,
    preferences: postListPreferences.lightbox,
    details: {
      isOpen: postListPreferences.lightbox.details.isOpen,
      createChild: post => h(PostListLightboxTags, {
        tags: computed(() => post.value?.tags),
        tagCategoryLibrary,
        copyTag: tag => copyText(tag, `Copied ${tag}`),
        openSearchPage: query => navigator.open(remotePages.searchUrl(query)),
        openWikiPage: tag => navigator.open(remotePages.wikiUrl(tag))
      })
    },
    favorite: {
      isFavorited: post => favoritesActions.isFavorited(post.id),
      add: post => announceFavoriteAdd(post.id, { favoritesActions, announce })
    }
  });
}
