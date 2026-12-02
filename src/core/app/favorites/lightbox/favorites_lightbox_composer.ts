import { Lightbox, LightboxDependencies, createLightbox } from "@/core/features/lightbox/lightbox";
import { Signal, computed } from "@/core/utils/reactive/signal";
import { AppPreferences } from "@/core/app/storage/app_preferences";
import { DEFAULT_FAVORITES_SEARCH_OPTIONS } from "@/core/features/favorites/search/favorites_search_options";
import { ExactSearchTerm } from "@/core/domain/search/terms/exact_search_term";
import { Favorite } from "@/core/features/favorites/favorite";
import { FavoriteLightboxFilters } from "@/core/app/favorites/lightbox/favorite_lightbox_filters";
import { FavoriteLightboxId } from "@/core/app/favorites/lightbox/favorite_lightbox_id";
import { FavoriteLightboxTags } from "@/core/app/favorites/lightbox/favorite_lightbox_tags";
import { FavoritesLightboxSearch } from "@/core/app/favorites/lightbox/favorites_lightbox_search";
import { FavoritesService } from "@/core/features/favorites/favorites_service";
import { FavoritesSession } from "@/core/features/favorites/session/favorites_session";
import { FavoritesWorkspace } from "@/core/app/favorites/workspace/favorites_workspace";
import { ListSequence } from "@/core/features/lightbox/navigation/list_sequence";
import { Navigator } from "@/core/boundary/ports/navigator/navigator";
import { RemotePages } from "@/core/boundary/ports/remote_pages/remote_pages";
import { TagCategoryResolver } from "@/core/features/tag_categories/tag_category_resolver";
import { h } from "@/core/ui/h/h";

const NO_FILTERS: ReadonlyMap<string, ExactSearchTerm> = new Map();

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
  tagCategoryResolver: Pick<TagCategoryResolver, "resolve">;
  navigator: Pick<Navigator, "open">;
  remotePages: Pick<RemotePages, "searchUrl" | "wikiUrl">;
  copyText: (text: string, message: string) => void;
}

export function composeFavoritesLightbox(dependencies: FavoritesLightboxDependencies): Omit<Lightbox<Favorite>, "open"> & {
  open: (favoritesSession: Pick<FavoritesSession, "matchedFavorites">, favorite: Favorite) => boolean;
} {
  const {
    scheduler, sizeObserver, viewport, remoteMedia, mediaResolver, lightboxActions, lightboxKeyBindings, favoritesPreferences, favoritesWorkspace,
    favoritesService, tagCategoryResolver, navigator, remotePages, copyText
  } = dependencies;
  const favoritesLightboxSearch = new Signal<FavoritesLightboxSearch | undefined>(undefined);
  const filters = computed(() => favoritesLightboxSearch.value?.filters.value ?? NO_FILTERS);
  const anchorQuery = computed(() => favoritesLightboxSearch.value?.anchorQuery.value ?? null);
  const undoCount = computed(() => favoritesLightboxSearch.value?.undoCount.value ?? 0);
  const readFavoritesLightboxSearch = (): FavoritesLightboxSearch => favoritesLightboxSearch.peek()!;
  const show = (favoritesSession: Pick<FavoritesSession, "matchedFavorites">, favorite: Favorite): boolean => lightbox.open(
    new ListSequence({ wraps: !favoritesPreferences.pagination.infiniteScroll.peek() }, favoritesSession.matchedFavorites),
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
      createContent: favorite => ({
        titleChild: h(FavoriteLightboxId, {
          postId: computed(() => favorite.value?.id),
          copyPostId: postId => copyText(postId, `Copied ID ${postId}`),
          findInAll: (): void => {
            favoritesWorkspace.searchInMatchingTab(DEFAULT_FAVORITES_SEARCH_OPTIONS.query);
            lightbox.close();
          },
          openPostPage: () => lightboxActions.openPostPage(favorite.peek()!)
        }),
        bodyChild: h(FavoriteLightboxTags<Favorite>, {
          favorite, filters, tagCategoryResolver,
          countFavoritesWithTag: favoritesService.countFavoritesWithTag,
          countMatchedFavorites: () => favoritesWorkspace.matchedFavorites.peek().length,
          countFilteredFavorites: exactSearchTerm => readFavoritesLightboxSearch().countFilteredFavorites(exactSearchTerm),
          isPlainSearch: query => favoritesWorkspace.isPlainSearch(query),
          addFilter: (exactSearchTerm, shownFavorite): void => {
            const previousFavorites = favoritesWorkspace.matchedFavorites.peek();

            readFavoritesLightboxSearch().addFilter(exactSearchTerm, shownFavorite);
            reopen(shownFavorite, previousFavorites);
          },
          search: (query, shownFavorite): void => {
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
      })
    },
    createTopStartChild: favorite => h(FavoriteLightboxFilters, {
      anchorQuery, filters, tagCategoryResolver, undoCount,
      removeFilter: (tag): void => {
        readFavoritesLightboxSearch().removeFilter(tag, favorite.peek()!);
        reopen(favorite.peek()!);
      },
      clearFilters: (): void => {
        readFavoritesLightboxSearch().clearFilters(favorite.peek()!);
        reopen(favorite.peek()!);
      },
      undo: (): void => {
        reopen(readFavoritesLightboxSearch().undo()!);
      }
    }),
    favorite: {
      isFavorited: favorite => favoritesService.isFavorited(favorite.id),
      add: (favorite): void => {
        favoritesService.actions.add(favorite.id).catch(console.error);
      }
    }
  });

  lightbox.settled.on(favorite => favoritesWorkspace.turnToPageContaining(favorite));
  lightbox.closed.on((favorite): void => {
    favoritesWorkspace.reveal(favorite);
    favoritesLightboxSearch.value = undefined;
  });
  return { ...lightbox, open };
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
