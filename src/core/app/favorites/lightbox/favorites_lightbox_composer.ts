import { Lightbox, LightboxDependencies, createLightbox } from "@/core/features/lightbox/lightbox";
import { Signal, computed, effect } from "@/core/utils/reactive/signal";
import { AppPreferences } from "@/core/app/storage/app_preferences";
import { DEFAULT_FAVORITES_SEARCH_OPTIONS } from "@/core/features/favorites/search/favorites_search_options";
import { ExactSearchTerm } from "@/core/domain/search/terms/exact_search_term";
import { Favorite } from "@/core/features/favorites/favorite";
import { FavoriteLightboxFilters } from "@/core/app/favorites/lightbox/favorite_lightbox_filters";
import { FavoriteLightboxTags } from "@/core/app/favorites/lightbox/favorite_lightbox_tags";
import { FavoritesLightboxSearch } from "@/core/app/favorites/lightbox/favorites_lightbox_search";
import { FavoritesService } from "@/core/features/favorites/favorites_service";
import { FavoritesSession } from "@/core/features/favorites/session/favorites_session";
import { FavoritesWorkspace } from "@/core/features/favorites/workspace/favorites_workspace";
import { ListSequence } from "@/core/features/lightbox/navigation/list_sequence";
import { Navigator } from "@/core/boundary/ports/navigator/navigator";
import { RemotePages } from "@/core/boundary/ports/remote_pages/remote_pages";
import { TagCategory } from "@/core/domain/tag/tag_category";
import { TagCategoryLibrary } from "@/core/features/tag_categories/tag_category_library";
import { announceFavoriteAdd } from "@/core/features/favorites/actions/favorite_add_announcer";
import { describeLightboxPositionGlowColor } from "@/core/app/favorites/lightbox/lightbox_position_glow_color_describer";
import { h } from "@/core/ui/h/h";

const NO_FILTERS: ReadonlyMap<string, ExactSearchTerm> = new Map();
const GLOW_COLOR_PROPERTY = "--fsg-LightboxPosition-glow-color";

export interface FavoritesLightboxDependencies {
  scheduler: LightboxDependencies<Favorite>["scheduler"];
  sizeObserver: LightboxDependencies<Favorite>["sizeObserver"];
  viewport: LightboxDependencies<Favorite>["viewport"];
  remoteMedia: LightboxDependencies<Favorite>["remoteMedia"];
  mediaResolver: LightboxDependencies<Favorite>["mediaResolver"];
  lightboxActions: LightboxDependencies<Favorite>["actions"];
  lightboxKeyBindings: LightboxDependencies<Favorite>["lightboxKeyBindings"];
  favoritesPreferences: Pick<AppPreferences["favorites"], "lightbox" | "pagination">;
  favoritesWorkspace: FavoritesWorkspace;
  favoritesService: Pick<FavoritesService, "isFavorited" | "actions" | "countFavoritesWithTag">;
  tagCategoryLibrary: Pick<TagCategoryLibrary, "get" | "getMany">;
  navigator: Pick<Navigator, "open">;
  remotePages: Pick<RemotePages, "searchUrl" | "wikiUrl">;
  copyText: (text: string, message: string) => void;
  announce: (message: string) => void;
}

export function composeFavoritesLightbox(dependencies: FavoritesLightboxDependencies): Omit<Lightbox<Favorite>, "open" | "prefetch"> & {
  open: (favoritesSession: Pick<FavoritesSession, "matchedFavorites">, favorite: Favorite) => boolean;
  prefetch: (favoritesSession: Pick<FavoritesSession, "matchedFavorites">, favorite: Favorite) => void;
} {
  const {
    scheduler, sizeObserver, viewport, remoteMedia, mediaResolver, lightboxActions, lightboxKeyBindings, favoritesPreferences, favoritesWorkspace,
    favoritesService, tagCategoryLibrary, navigator, remotePages, copyText, announce
  } = dependencies;
  const favoritesLightboxSearch = new Signal<FavoritesLightboxSearch | undefined>(undefined);
  const filters = computed(() => favoritesLightboxSearch.value?.filters.value ?? NO_FILTERS);
  const anchorQuery = computed(() => favoritesLightboxSearch.value?.anchorQuery.value ?? null);
  const undoCount = computed(() => favoritesLightboxSearch.value?.undoCount.value ?? 0);
  const readFavoritesLightboxSearch = (): FavoritesLightboxSearch => favoritesLightboxSearch.peek()!;
  const tagCategory = new Signal<TagCategory | undefined>(undefined);
  const recordSearchedTag = (tag: string | undefined): void => {
    tagCategory.value = tag === undefined ? undefined : tagCategoryLibrary.get(tag);
  };
  const createListSequence = (favoritesSession: Pick<FavoritesSession, "matchedFavorites">): ListSequence<Favorite> => new ListSequence(
    { wraps: !favoritesPreferences.pagination.infiniteScroll.peek() },
    favoritesSession.matchedFavorites
  );
  const show = (favoritesSession: Pick<FavoritesSession, "matchedFavorites">, favorite: Favorite): boolean => lightbox.open(
    createListSequence(favoritesSession),
    favorite
  );
  const open = (favoritesSession: Pick<FavoritesSession, "matchedFavorites">, favorite: Favorite): boolean => {
    favoritesLightboxSearch.value = new FavoritesLightboxSearch({ originTabId: favoritesWorkspace.activeTabId.peek() }, { favoritesWorkspace });
    return show(favoritesSession, favorite);
  };
  const reopen = (favorite: Favorite, previousFavorites: readonly Favorite[] = []): void => {
    const favoritesSession = favoritesWorkspace.activeFavoritesSession.peek();

    show(favoritesSession, findLandingFavorite(favorite, previousFavorites, favoritesSession.matchedFavorites.peek()));
  };
  const lightbox = createLightbox<Favorite>({
    scheduler, sizeObserver, viewport, remoteMedia, mediaResolver, actions: lightboxActions, lightboxKeyBindings, preferences: favoritesPreferences.lightbox,
    locateItem: favorite => favoritesWorkspace.locate(favorite),
    details: {
      isOpen: favoritesPreferences.lightbox.details.isOpen,
      createChild: favorite => h(FavoriteLightboxTags<Favorite>, {
          favorite, filters, tagCategoryLibrary,
          countFavoritesWithTag: favoritesService.countFavoritesWithTag,
          countMatchedFavorites: () => favoritesWorkspace.matchedFavorites.peek().length,
          countFilteredFavorites: exactSearchTerm => readFavoritesLightboxSearch().countFilteredFavorites(exactSearchTerm),
          isPlainSearch: query => favoritesWorkspace.isPlainSearch(query),
          addFilter: (exactSearchTerm, shownFavorite): void => {
            const previousFavorites = favoritesWorkspace.matchedFavorites.peek();

            recordSearchedTag(exactSearchTerm.value);
            readFavoritesLightboxSearch().addFilter(exactSearchTerm, shownFavorite);
            reopen(shownFavorite, previousFavorites);
          },
          search: (query, shownFavorite): void => {
            recordSearchedTag(query);
            readFavoritesLightboxSearch().search(query, shownFavorite);
            show(favoritesWorkspace.activeFavoritesSession.peek(), shownFavorite);
          },
          searchInGrid: (query): void => {
            readFavoritesLightboxSearch().search(query, favorite.peek()!);
            lightbox.close();
          },
          copyTag: tag => copyText(tag, `Copied ${tag}`),
          openSearchPage: query => navigator.open(remotePages.searchUrl(query)),
          openWikiPage: tag => navigator.open(remotePages.wikiUrl(tag))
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
        recordSearchedTag(tag);
        readFavoritesLightboxSearch().removeFilter(tag, favorite.peek()!);
        reopen(favorite.peek()!);
      },
      clearFilters: (): void => {
        recordSearchedTag(undefined);
        readFavoritesLightboxSearch().clearFilters(favorite.peek()!);
        reopen(favorite.peek()!);
      },
      undo: (): void => {
        recordSearchedTag(undefined);
        reopen(readFavoritesLightboxSearch().undo()!);
      }
    }),
    favorite: {
      isFavorited: favorite => favoritesService.isFavorited(favorite.id),
      add: favorite => announceFavoriteAdd(favorite.id, {
        favoritesActions: { add: postId => favoritesService.actions.add(postId), isFavorited: postId => favoritesService.isFavorited(postId) }, announce
      })
    }
  });

  lightbox.settled.on(favorite => favoritesWorkspace.turnToPageContaining(favorite));
  lightbox.closed.on((favorite): void => {
    favoritesWorkspace.reveal(favorite);
    favoritesLightboxSearch.value = undefined;
  });
  return {
    ...lightbox,
    open,
    prefetch: (favoritesSession, favorite): void => lightbox.prefetch(createListSequence(favoritesSession), favorite),
    createView: (): HTMLElement => {
      const view = lightbox.createView();

      effect(() => {
        const lightboxPositionGlowColor = describeLightboxPositionGlowColor(tagCategory.value);

        if (lightboxPositionGlowColor === undefined) {
          view.style.removeProperty(GLOW_COLOR_PROPERTY);
        } else {
          view.style.setProperty(GLOW_COLOR_PROPERTY, lightboxPositionGlowColor);
        }
      });
      return view;
    }
  };
}

function findLandingFavorite(favorite: Favorite, previousFavorites: readonly Favorite[], matchedFavorites: readonly Favorite[]): Favorite {
  const matchedFavoriteSet = new Set(matchedFavorites);

  if (matchedFavoriteSet.has(favorite)) {
    return favorite;
  }
  const index = previousFavorites.indexOf(favorite);
  return previousFavorites.slice(index + 1).find(previousFavorite => matchedFavoriteSet.has(previousFavorite)) ??
    previousFavorites.slice(0, index).findLast(previousFavorite => matchedFavoriteSet.has(previousFavorite)) ??
    matchedFavorites[0]!;
}
