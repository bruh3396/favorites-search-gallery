import { Lightbox, LightboxDependencies, createLightbox } from "@/core/features/lightbox/lightbox";
import { MobileLightboxDialogDependencies, composeMobileLightboxDialog } from "@/core/features/lightbox/mobile/dialog/mobile_lightbox_dialog_composer";
import { Signal, computed } from "@/core/utils/reactive/signal";
import { AnchoredMenu } from "@/core/ui/components/mobile/anchored_menu/anchored_menu";
import { AnchoredMenuAnchor } from "@/core/ui/components/mobile/anchored_menu/anchored_menu_anchor";
import { BackStack } from "@/core/ui/back_stack/back_stack";
import { FavoritesActions } from "@/core/features/favorites/actions/favorites_actions";
import { MOBILE_LIGHTBOX_CONFIGURATION } from "@/core/features/lightbox/mobile/mobile_lightbox_configuration";
import { MediaSequence } from "@/core/features/lightbox/navigation/media_sequence";
import { MobileChip } from "@/core/ui/components/mobile/mobile_chip/mobile_chip";
import { MobilePostListPreferences } from "@/core/app/post_list/mobile/mobile_post_list_preferences";
import { Navigator } from "@/core/boundary/ports/navigator/navigator";
import { Post } from "@/core/domain/post/post";
import { PostListLightboxTags } from "@/core/app/post_list/lightbox/post_list_lightbox_tags";
import { RemotePages } from "@/core/boundary/ports/remote_pages/remote_pages";
import { TagCategoryLibrary } from "@/core/features/tag_categories/tag_category_library";
import { announceFavoriteAdd } from "@/core/features/favorites/actions/favorite_add_announcer";
import { h } from "@/core/ui/h/h";

export interface MobilePostListLightboxDependencies {
  scheduler: LightboxDependencies<Post>["scheduler"] & MobileLightboxDialogDependencies<Post>["scheduler"];
  sizeObserver: MobileLightboxDialogDependencies<Post>["sizeObserver"];
  viewport: LightboxDependencies<Post>["viewport"] & MobileLightboxDialogDependencies<Post>["viewport"];
  remoteMedia: LightboxDependencies<Post>["remoteMedia"];
  mediaResolver: LightboxDependencies<Post>["mediaResolver"];
  lightboxActions: MobileLightboxDialogDependencies<Post>["lightboxActions"];
  locateItem: MobileLightboxDialogDependencies<Post>["locateItem"];
  mobilePostListPreferences: Pick<MobilePostListPreferences, "lightbox">;
  favoritesActions: Pick<FavoritesActions, "add" | "isFavorited">;
  backStack: MobileLightboxDialogDependencies<Post>["backStack"] & Pick<BackStack, "push">;
  mediaSequence: MediaSequence<Post>;
  tagCategoryLibrary: Pick<TagCategoryLibrary, "loaded" | "get" | "fetchMissing">;
  navigator: Pick<Navigator, "open">;
  remotePages: Pick<RemotePages, "searchUrl" | "wikiUrl">;
  copyText: (text: string, message: string) => void;
  announce: (message: string) => void;
}

export function composeMobilePostListLightbox(dependencies: MobilePostListLightboxDependencies): {
  lightbox: Lightbox<Post>;
  open: (post: Post) => boolean;
  createView: () => HTMLElement;
} {
  const {
    scheduler, sizeObserver, viewport, remoteMedia, mediaResolver, lightboxActions, locateItem, mobilePostListPreferences, favoritesActions, backStack,
    mediaSequence, tagCategoryLibrary, navigator, remotePages, copyText, announce
  } = dependencies;
  const lightboxPreferences = mobilePostListPreferences.lightbox;
  const lightbox = createLightbox<Post>(MOBILE_LIGHTBOX_CONFIGURATION, { scheduler, viewport, remoteMedia, mediaResolver, preferences: lightboxPreferences });
  const anchoredMenuAnchor = new Signal<AnchoredMenuAnchor | null>(null);
  return {
    lightbox,
    open: (post): boolean => {
      const isOpened = lightbox.open(mediaSequence, post);

      if (isOpened) {
        backStack.push(() => lightbox.close());
      }
      return isOpened;
    },
    createView: (): HTMLElement => composeMobileLightboxDialog<Post>({
      scheduler, sizeObserver, viewport, lightbox, lightboxActions, lightboxPreferences, backStack, locateItem,
      lightboxDetails: {
        createChild: post => [
          h(PostListLightboxTags, {
            tags: computed(() => post.value?.tags),
            tagCategoryLibrary,
            copyTag: tag => copyText(tag, `Copied ${tag}`),
            openSearchPage: query => navigator.open(remotePages.searchUrl(query)),
            openWikiPage: tag => navigator.open(remotePages.wikiUrl(tag)),
            renderTag: (tag, listMenuItems) => {
              const chip = h(MobileChip, {
                label: tag, pressed: new Signal(false),
                onClick: (): void => {
                  anchoredMenuAnchor.value = { element: chip, listItems: listMenuItems };
                }
              });
              return chip;
            }
          }),
          h(AnchoredMenu, {
            anchoredMenuAnchor,
            close: (): void => {
              anchoredMenuAnchor.value = null;
            }
          })
        ]
      },
      lightboxFavorite: {
        isFavorited: post => favoritesActions.isFavorited(post.id),
        add: post => announceFavoriteAdd(post.id, { favoritesActions, announce })
      }
    })
  };
}
