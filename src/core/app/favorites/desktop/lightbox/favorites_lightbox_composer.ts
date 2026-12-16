import { DEFAULT_LIGHTBOX_CONFIGURATION, Lightbox, LightboxDependencies, createLightbox } from "@/core/features/lightbox/lightbox";
import { LightboxDialogDependencies, composeLightboxDialog } from "@/core/features/lightbox/desktop/dialog/lightbox_dialog_composer";
import { DEFAULT_FAVORITES_SEARCH_OPTIONS } from "@/core/features/favorites/search/favorites_search_options";
import { Favorite } from "@/core/features/favorites/favorite";
import { FavoriteLightboxFilters } from "@/core/app/favorites/desktop/lightbox/favorite_lightbox_filters";
import { FavoriteLightboxTags } from "@/core/app/favorites/lightbox/favorite_lightbox_tags";
import { FavoritesLightboxSession } from "@/core/app/favorites/lightbox/favorites_lightbox_session";
import { FavoritesPreferences } from "@/core/app/favorites/desktop/favorites_preferences";
import { FavoritesSearch } from "@/core/features/favorites/search/favorites_search";
import { FavoritesService } from "@/core/features/favorites/favorites_service";
import { FavoritesWorkspace } from "@/core/app/favorites/workspace/favorites_workspace";
import { ListSequence } from "@/core/features/lightbox/navigation/list_sequence";
import { Navigator } from "@/core/boundary/ports/navigator/navigator";
import { RemotePages } from "@/core/boundary/ports/remote_pages/remote_pages";
import { TagCategoryLibrary } from "@/core/features/tag_categories/tag_category_library";
import { Token } from "@/core/ui/components/desktop/token/token";
import { announceFavoriteAdd } from "@/core/features/favorites/actions/favorite_add_announcer";
import { effect } from "@/core/utils/reactive/signal";
import { h } from "@/core/ui/h/h";

const GLOW_COLOR_PROPERTY = "--fsg-LightboxPosition-glow-color";

export interface FavoritesLightboxDependencies {
  scheduler: LightboxDependencies<Favorite>["scheduler"] & LightboxDialogDependencies<Favorite>["scheduler"];
  sizeObserver: LightboxDialogDependencies<Favorite>["sizeObserver"];
  viewport: LightboxDependencies<Favorite>["viewport"];
  remoteMedia: LightboxDependencies<Favorite>["remoteMedia"] & LightboxDialogDependencies<Favorite>["remoteMedia"];
  mediaResolver: LightboxDependencies<Favorite>["mediaResolver"];
  lightboxActions: LightboxDialogDependencies<Favorite>["lightboxActions"];
  lightboxKeyBindings: LightboxDialogDependencies<Favorite>["lightboxKeyBindings"];
  favoritesPreferences: Pick<FavoritesPreferences, "lightbox">;
  favoritesWorkspace: FavoritesWorkspace;
  favoritesService: Pick<FavoritesService, "isFavorited" | "actions" | "countFavoritesWithTag">;
  tagCategoryLibrary: Pick<TagCategoryLibrary, "get" | "getMany">;
  navigator: Pick<Navigator, "open">;
  remotePages: Pick<RemotePages, "searchUrl" | "wikiUrl">;
  copyText: (text: string, message: string) => void;
  announce: (message: string) => void;
}

export function composeFavoritesLightbox(dependencies: FavoritesLightboxDependencies): {
  lightbox: Lightbox<Favorite>;
  open: (favoritesSearch: Pick<FavoritesSearch, "matchedFavorites">, favorite: Favorite) => boolean;
  prefetch: (favoritesSearch: Pick<FavoritesSearch, "matchedFavorites">, favorite: Favorite) => void;
  createView: () => HTMLElement;
} {
  const {
    scheduler, sizeObserver, viewport, remoteMedia, mediaResolver, lightboxActions, lightboxKeyBindings, favoritesPreferences, favoritesWorkspace,
    favoritesService, tagCategoryLibrary, navigator, remotePages, copyText, announce
  } = dependencies;
  const lightbox = createLightbox<Favorite>(DEFAULT_LIGHTBOX_CONFIGURATION, {
    scheduler, viewport, remoteMedia, mediaResolver, preferences: favoritesPreferences.lightbox
  });
  const favoritesLightboxSession = new FavoritesLightboxSession({ lightbox, favoritesWorkspace, tagCategoryLibrary, close: (): void => lightbox.close() });
  const { filters, anchorQuery, undoCount } = favoritesLightboxSession;
  const createView = (): HTMLElement => {
    const focusView = (): void => view.focus({ preventScroll: true });
    const view = composeLightboxDialog<Favorite>({
      scheduler, sizeObserver, viewport, remoteMedia, mediaResolver, lightbox, lightboxActions, lightboxKeyBindings,
      lightboxPreferences: favoritesPreferences.lightbox,
      locateItem: favorite => favoritesWorkspace.locate(favorite),
      lightboxDetails: {
        isOpen: favoritesPreferences.lightbox.details.isOpen,
        createChild: favorite => h(FavoriteLightboxTags<Favorite>, {
          favorite, filters, tagCategoryLibrary,
          countFavoritesWithTag: favoritesService.countFavoritesWithTag,
          countMatchedFavorites: () => favoritesWorkspace.matchedFavorites.peek().length,
          countFilteredFavorites: exactSearchTerm => favoritesLightboxSession.countFilteredFavorites(exactSearchTerm),
          isPlainSearch: query => favoritesWorkspace.isPlainSearch(query),
          addFilter: (exactSearchTerm, shownFavorite) => favoritesLightboxSession.addFilter(exactSearchTerm, shownFavorite),
          search: (query, shownFavorite) => favoritesLightboxSession.search(query, shownFavorite),
          searchInGrid: query => favoritesLightboxSession.searchInGrid(query, favorite.peek()!),
          copyTag: tag => copyText(tag, `Copied ${tag}`),
          openSearchPage: query => navigator.open(remotePages.searchUrl(query)),
          openWikiPage: tag => navigator.open(remotePages.wikiUrl(tag)),
          searchPageShortcut: "Middle",
          renderTag: (tag, isSelected, listMenuItems) => h(Token, {
            label: tag, selected: isSelected, listItems: listMenuItems, onMiddleClick: () => navigator.open(remotePages.searchUrl(tag))
          })
        })
      },
      listMoreMenuItems: () => [
        {
          label: "Find in All", icon: "locate",
          onChoose: (): void => {
            favoritesWorkspace.searchInMatchingTab(DEFAULT_FAVORITES_SEARCH_OPTIONS.query);
            lightbox.close();
          }
        }
      ],
      createTopStartChild: favorite => h(FavoriteLightboxFilters, {
        anchorQuery, filters, tagCategoryLibrary, undoCount,
        removeFilter: (tag): void => {
          favoritesLightboxSession.removeFilter(tag, favorite.peek()!);
          focusView();
        },
        clearFilters: (): void => {
          favoritesLightboxSession.clearFilters(favorite.peek()!);
          focusView();
        },
        undo: (): void => {
          favoritesLightboxSession.undo();
          focusView();
        },
        undoAll: (): void => {
          favoritesLightboxSession.undoAll();
          focusView();
        }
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
  };
  return {
    lightbox,
    open: (favoritesSearch, favorite): boolean => favoritesLightboxSession.open(favoritesSearch, favorite),
    prefetch: (favoritesSearch, favorite): void => lightbox.prefetch(new ListSequence(favoritesSearch.matchedFavorites), favorite),
    createView
  };
}
