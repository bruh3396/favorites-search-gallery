import { Lightbox, LightboxDependencies, createLightbox } from "@/core/features/lightbox/lightbox";
import { MobileLightboxDialogDependencies, composeMobileLightboxDialog } from "@/core/features/lightbox/mobile/dialog/mobile_lightbox_dialog_composer";
import { Readable, Signal, computed, effect } from "@/core/utils/reactive/signal";
import { AnchoredMenu } from "@/core/ui/components/mobile/anchored_menu/anchored_menu";
import { BackStack } from "@/core/ui/back_stack/back_stack";
import { ContextMenuItem } from "@/core/ui/components/shared/context_menu/context_menu_item";
import { Favorite } from "@/core/features/favorites/favorite";
import { FavoriteLightboxTags } from "@/core/app/favorites/lightbox/favorite_lightbox_tags";
import { FavoritesLightboxSession } from "@/core/app/favorites/lightbox/favorites_lightbox_session";
import { FavoritesSearch } from "@/core/features/favorites/search/favorites_search";
import { FavoritesService } from "@/core/features/favorites/favorites_service";
import { FavoritesWorkspace } from "@/core/app/favorites/workspace/favorites_workspace";
import { MobileChip } from "@/core/ui/components/mobile/mobile_chip/mobile_chip";
import { MobileFavoriteLightboxFilters } from "@/core/app/favorites/mobile/lightbox/mobile_favorite_lightbox_filters";
import { MobileFavoritesPreferences } from "@/core/app/favorites/mobile/mobile_favorites_preferences";
import { Navigator } from "@/core/boundary/ports/navigator/navigator";
import { RemotePages } from "@/core/boundary/ports/remote_pages/remote_pages";
import { TagCategoryLibrary } from "@/core/features/tag_categories/tag_category_library";
import { announceFavoriteAdd } from "@/core/features/favorites/actions/favorite_add_announcer";
import { h } from "@/core/ui/h/h";

const GLOW_COLOR_PROPERTY = "--fsg-MobileLightboxPosition-glow-color";

interface PressedTag {
  readonly anchor: HTMLElement;
  readonly listMenuItems: () => readonly ContextMenuItem[];
}

export interface MobileFavoritesLightboxDependencies {
  scheduler: LightboxDependencies<Favorite>["scheduler"] & MobileLightboxDialogDependencies<Favorite>["scheduler"];
  sizeObserver: MobileLightboxDialogDependencies<Favorite>["sizeObserver"];
  viewport: LightboxDependencies<Favorite>["viewport"];
  remoteMedia: LightboxDependencies<Favorite>["remoteMedia"];
  mediaResolver: LightboxDependencies<Favorite>["mediaResolver"];
  lightboxActions: MobileLightboxDialogDependencies<Favorite>["lightboxActions"];
  mobileFavoritesPreferences: Pick<MobileFavoritesPreferences, "lightbox">;
  favoritesWorkspace: FavoritesWorkspace;
  favoritesService: Pick<FavoritesService, "isFavorited" | "actions" | "countFavoritesWithTag">;
  tagCategoryLibrary: Pick<TagCategoryLibrary, "get" | "getMany">;
  navigator: Pick<Navigator, "open">;
  remotePages: Pick<RemotePages, "searchUrl" | "wikiUrl">;
  backStack: MobileLightboxDialogDependencies<Favorite>["backStack"] & Pick<BackStack, "push" | "layerCount">;
  copyText: (text: string, message: string) => void;
  announce: (message: string) => void;
}

export function composeMobileFavoritesLightbox(dependencies: MobileFavoritesLightboxDependencies): {
  lightbox: Lightbox<Favorite>;
  open: (favoritesSearch: Pick<FavoritesSearch, "matchedFavorites">, favorite: Favorite) => boolean;
  createView: () => HTMLElement;
} {
  const {
    scheduler, sizeObserver, viewport, remoteMedia, mediaResolver, lightboxActions, mobileFavoritesPreferences, favoritesWorkspace, favoritesService,
    tagCategoryLibrary, navigator, remotePages, backStack, copyText, announce
  } = dependencies;
  const lightboxPreferences = mobileFavoritesPreferences.lightbox;
  const lightbox = createLightbox<Favorite>({ scheduler, viewport, remoteMedia, mediaResolver, preferences: lightboxPreferences });
  let lightboxLayerCount = 0;
  const favoritesLightboxSession = new FavoritesLightboxSession({
    lightbox, favoritesWorkspace, tagCategoryLibrary,
    close: () => backStack.back(backStack.layerCount - lightboxLayerCount + 1)
  });
  const { filters, anchorQuery, undoCount } = favoritesLightboxSession;
  const pressedTag = new Signal<PressedTag | null>(null);
  const createDetailsChild = (favorite: Readable<Favorite | undefined>): HTMLElement[] => [
    h(FavoriteLightboxTags<Favorite>, {
      favorite, filters, tagCategoryLibrary,
      countFavoritesWithTag: favoritesService.countFavoritesWithTag,
      countMatchedFavorites: () => favoritesWorkspace.matchedFavorites.peek().length,
      countFilteredFavorites: exactSearchTerm => favoritesLightboxSession.countFilteredFavorites(exactSearchTerm),
      isPlainSearch: query => favoritesWorkspace.isPlainSearch(query),
      addFilter: (exactSearchTerm, shownFavorite): void => {
        backStack.back();
        favoritesLightboxSession.addFilter(exactSearchTerm, shownFavorite);
      },
      search: (query, shownFavorite): void => {
        backStack.back();
        favoritesLightboxSession.search(query, shownFavorite);
      },
      searchInGrid: query => favoritesLightboxSession.searchInGrid(query, favorite.peek()!),
      copyTag: tag => copyText(tag, `Copied ${tag}`),
      openSearchPage: query => navigator.open(remotePages.searchUrl(query)),
      openWikiPage: tag => navigator.open(remotePages.wikiUrl(tag)),
      renderTag: (tag, isSelected, listMenuItems) => {
        const chip = h(MobileChip, {
          label: tag, pressed: isSelected,
          onClick: (): void => {
            pressedTag.value = { anchor: chip, listMenuItems };
          }
        });
        return chip;
      }
    }),
    h(AnchoredMenu, {
      anchor: computed(() => pressedTag.value?.anchor ?? null),
      anchoredMenuItems: computed(() => pressedTag.value?.listMenuItems() ?? []),
      close: (): void => {
        pressedTag.value = null;
      }
    })
  ];
  return {
    lightbox,
    open: (favoritesSearch, favorite): boolean => {
      const isOpened = favoritesLightboxSession.open(favoritesSearch, favorite);

      if (isOpened) {
        backStack.push(() => lightbox.close());
        lightboxLayerCount = backStack.layerCount;
      }
      return isOpened;
    },
    createView: (): HTMLElement => {
      const view = composeMobileLightboxDialog<Favorite>({
        scheduler, sizeObserver, viewport, lightbox, lightboxActions, lightboxPreferences, backStack,
        locateItem: favorite => favoritesWorkspace.locate(favorite),
        lightboxDetails: { createChild: createDetailsChild },
        createTopAccessoryChild: currentFavorite => h(MobileFavoriteLightboxFilters, {
          anchorQuery, filters, tagCategoryLibrary, undoCount,
          removeFilter: tag => favoritesLightboxSession.removeFilter(tag, currentFavorite.peek()!),
          clearFilters: () => favoritesLightboxSession.clearFilters(currentFavorite.peek()!),
          undo: () => favoritesLightboxSession.undo(),
          undoAll: () => favoritesLightboxSession.undoAll()
        }),
        lightboxFavorite: {
          isFavorited: favorite => favoritesService.isFavorited(favorite.id),
          add: favorite => announceFavoriteAdd(favorite.id, {
            favoritesActions: { add: postId => favoritesService.actions.add(postId), isFavorited: postId => favoritesService.isFavorited(postId) }, announce
          })
        }
      });

      view.style.setProperty(GLOW_COLOR_PROPERTY, "var(--fsg-color-tag)");
      effect(() => {
        const tagCategory = favoritesLightboxSession.searchedTagCategory.value;

        if (tagCategory === undefined) {
          delete view.dataset.tagCategory;
        } else {
          view.dataset.tagCategory = tagCategory;
        }
      });
      return view;
    }
  };
}
