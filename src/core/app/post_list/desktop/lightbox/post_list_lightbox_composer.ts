import { DEFAULT_LIGHTBOX_CONFIGURATION, Lightbox, LightboxDependencies, createLightbox } from "@/core/features/lightbox/lightbox";
import { LightboxDialogDependencies, composeLightboxDialog } from "@/core/features/lightbox/desktop/dialog/lightbox_dialog_composer";
import { FavoritesActions } from "@/core/features/favorites/actions/favorites_actions";
import { Navigator } from "@/core/boundary/ports/navigator/navigator";
import { Post } from "@/core/domain/post/post";
import { PostListLightboxTags } from "@/core/app/post_list/lightbox/post_list_lightbox_tags";
import { PostListPreferences } from "@/core/app/post_list/desktop/post_list_preferences";
import { RemotePages } from "@/core/boundary/ports/remote_pages/remote_pages";
import { TagCategoryLibrary } from "@/core/features/tag_categories/tag_category_library";
import { Token } from "@/core/ui/components/desktop/token/token";
import { announceFavoriteAdd } from "@/core/features/favorites/actions/favorite_add_announcer";
import { computed } from "@/core/utils/reactive/signal";
import { h } from "@/core/ui/h/h";

export interface PostListLightboxDependencies {
  scheduler: LightboxDependencies<Post>["scheduler"] & LightboxDialogDependencies<Post>["scheduler"];
  sizeObserver: LightboxDialogDependencies<Post>["sizeObserver"];
  viewport: LightboxDependencies<Post>["viewport"];
  remoteMedia: LightboxDependencies<Post>["remoteMedia"] & LightboxDialogDependencies<Post>["remoteMedia"];
  mediaResolver: LightboxDependencies<Post>["mediaResolver"];
  lightboxActions: LightboxDialogDependencies<Post>["lightboxActions"];
  lightboxKeyBindings: LightboxDialogDependencies<Post>["lightboxKeyBindings"];
  locateItem: LightboxDialogDependencies<Post>["locateItem"];
  postListPreferences: Pick<PostListPreferences, "lightbox">;
  favoritesActions: Pick<FavoritesActions, "add" | "isFavorited">;
  tagCategoryLibrary: Pick<TagCategoryLibrary, "loaded" | "get" | "fetchMissing">;
  navigator: Pick<Navigator, "open">;
  remotePages: Pick<RemotePages, "searchUrl" | "wikiUrl">;
  copyText: (text: string, message: string) => void;
  announce: (message: string) => void;
}

export function composePostListLightbox(dependencies: PostListLightboxDependencies): { lightbox: Lightbox<Post>; createView: () => HTMLElement } {
  const {
    scheduler, sizeObserver, viewport, remoteMedia, mediaResolver, lightboxActions, lightboxKeyBindings, locateItem, postListPreferences, favoritesActions,
    tagCategoryLibrary, navigator, remotePages, copyText, announce
  } = dependencies;
  const lightbox = createLightbox<Post>(DEFAULT_LIGHTBOX_CONFIGURATION, {
    scheduler, viewport, remoteMedia, mediaResolver, preferences: postListPreferences.lightbox
  });
  return {
    lightbox,
    createView: (): HTMLElement => composeLightboxDialog<Post>({
      scheduler, sizeObserver, viewport, remoteMedia, mediaResolver, lightbox, lightboxActions, lightboxKeyBindings, locateItem,
      lightboxPreferences: postListPreferences.lightbox,
      lightboxDetails: {
        isOpen: postListPreferences.lightbox.details.isOpen,
        createChild: post => h(PostListLightboxTags, {
          tags: computed(() => post.value?.tags),
          tagCategoryLibrary,
          copyTag: tag => copyText(tag, `Copied ${tag}`),
          openSearchPage: query => navigator.open(remotePages.searchUrl(query)),
          openWikiPage: tag => navigator.open(remotePages.wikiUrl(tag)),
          searchPageShortcut: "Middle",
          renderTag: (tag, listMenuItems) => h(Token, {
            label: tag, listItems: listMenuItems, onMiddleClick: () => navigator.open(remotePages.searchUrl(tag))
          })
        })
      },
      lightboxFavorite: {
        isFavorited: post => favoritesActions.isFavorited(post.id),
        add: post => announceFavoriteAdd(post.id, { favoritesActions, announce })
      }
    })
  };
}
