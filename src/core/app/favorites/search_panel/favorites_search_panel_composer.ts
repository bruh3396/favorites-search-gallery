import { PostGridDependencies, composePostGrid } from "@/core/ui/post_grid/post_grid_composer";
import { Readable, computed } from "@/core/utils/reactive/signal";
import { AppPreferences } from "@/core/app/storage/app_preferences";
import { CountToggleButton } from "@/core/ui/components/count_toggle_button/count_toggle_button";
import { Favorite } from "@/core/features/favorites/favorite";
import { FavoriteAspectRatioRecorder } from "@/core/features/favorites/search_panel/favorite_aspect_ratio_recorder";
import { FavoritesCommand } from "@/core/app/favorites/commands/favorites_command";
import { FavoritesSearchPanel } from "@/core/app/favorites/search_panel/favorites_search_panel";
import { FavoritesService } from "@/core/features/favorites/favorites_service";
import { FavoritesTab } from "@/core/features/favorites/workspace/favorites_tab";
import { KeyBindings } from "@/core/ui/key_bindings/key_bindings";
import { MediaItem } from "@/core/domain/media/media_item";
import { MediaResolver } from "@/core/domain/media/media_resolver";
import { Navigator } from "@/core/boundary/ports/navigator/navigator";
import { PostActions } from "@/core/features/post_actions/post_actions";
import { RemotePages } from "@/core/boundary/ports/remote_pages/remote_pages";
import { Scheduler } from "@/core/boundary/ports/scheduler/scheduler";
import { SearchHistory } from "@/core/utils/collection/search_history";
import { SizeObserver } from "@/core/boundary/ports/size_observer/size_observer";
import { SkeletonGrid } from "@/core/ui/post_grid/skeleton_grid";
import { SnippetLibrary } from "@/core/features/snippets/snippet_library";
import { StoredValue } from "@/core/utils/storage/stored_value";
import { TagCategoryLibrary } from "@/core/features/tag_categories/tag_category_library";
import { TileHeart } from "@/core/ui/post_grid/tile/tile_heart";
import { VisibilityObserver } from "@/core/boundary/ports/visibility_observer/visibility_observer";
import { composeFavoritesSearchOptionsRow } from "@/core/app/favorites/search_options/favorites_search_options_row_composer";
import { createFavoritesAutocomplete } from "@/core/app/favorites/autocomplete/favorites_autocomplete";
import { formatCommandTitle } from "@/core/ui/key_bindings/command_title_formatter";
import { h } from "@/core/ui/h/h";
import { mergeOccurrences } from "@/core/utils/reactive/occurrence_merger";
import { scanSearchBoxTextSpans } from "@/core/app/search_box_text_span_scanner";

export interface FavoritesSearchPanelConfiguration {
  readonly userOwnsFavorites: boolean;
}

export interface FavoritesSearchPanelDependencies {
  favoritesService: Pick<
    FavoritesService,
    "loadState" | "searchable" | "hydrated" | "getTagsStartingWith" | "countFavoritesWithTag" | "isFavorited" | "actions"
  >;
  favoritesPreferences: Pick<AppPreferences["favorites"], "grid" | "pagination">;
  favoritesSearchOptionsVisible: StoredValue<boolean>;
  keyBindings: Readable<Pick<KeyBindings<FavoritesCommand>, "toggleSearchOptions">>;
  searchHistory: Pick<SearchHistory, "submittedQueries" | "record">;
  favoriteAspectRatioRecorder: Pick<FavoriteAspectRatioRecorder, "aspectRatios">;
  visibilityObserver: VisibilityObserver;
  sizeObserver: SizeObserver;
  thumbnailLoader: PostGridDependencies<Favorite>["thumbnailLoader"];
  paused: Readable<boolean>;
  remoteMedia: PostGridDependencies<Favorite>["remoteMedia"];
  remotePages: Pick<RemotePages, "postUrl" | "searchUrl">;
  navigator: Pick<Navigator, "open">;
  openLightbox: (favorite: Favorite) => boolean;
  prefetchLightbox: (favorite: Favorite) => void;
  cancelLightboxPrefetch: () => void;
  postActions: Pick<PostActions, "openOriginal">;
  snippetLibrary: Pick<SnippetLibrary, "snippets" | "recordUse">;
  tagCategoryLibrary: Pick<TagCategoryLibrary, "get">;
  mediaResolver: Pick<MediaResolver, "corrected" | "readMedia">;
  scheduler: Pick<Scheduler, "requestFrame" | "schedule">;
  pinnedPostIds: Readable<ReadonlySet<string>>;
}

export function composeFavoritesSearchPanel(
  favoritesTab: FavoritesTab,
  configuration: FavoritesSearchPanelConfiguration,
  dependencies: FavoritesSearchPanelDependencies
): HTMLElement {
  const {
    favoritesService, favoritesPreferences, favoritesSearchOptionsVisible, keyBindings, searchHistory, favoriteAspectRatioRecorder,
    visibilityObserver, sizeObserver, thumbnailLoader, paused, remoteMedia, remotePages, navigator, openLightbox, prefetchLightbox, cancelLightboxPrefetch,
    postActions, snippetLibrary, tagCategoryLibrary, mediaResolver, scheduler, pinnedPostIds
  } = dependencies;
  const { textAssist, activeDescendantElement, popupChild } = createFavoritesAutocomplete({
    favoritesService, snippetLibrary, tagCategoryLibrary, navigator
  });
  const { changedSearchOptionCount } = favoritesTab.session;
  return h(FavoritesSearchPanel, {
    favoritesService,
    favoritesSession: favoritesTab.session,
    submittedQueries: searchHistory.submittedQueries,
    submit: query => {
      favoritesTab.session.submit(query);
      searchHistory.record(query);
    },
    focusSearch: favoritesTab.focusSearch,
    fieldTrailingChild: h(CountToggleButton, {
      icon: "listFilter",
      label: "Search Options",
      title: computed(() => formatCommandTitle("Search Options", keyBindings.value.toggleSearchOptions)),
      pressed: favoritesSearchOptionsVisible,
      count: changedSearchOptionCount,
      onClick: () => favoritesSearchOptionsVisible.set(!favoritesSearchOptionsVisible.peek())
    }),
    subheaderChild: h(
      "div",
      { hidden: computed(() => !favoritesSearchOptionsVisible.value) },
      composeFavoritesSearchOptionsRow({ userOwnsFavorites: configuration.userOwnsFavorites }, { favoritesSession: favoritesTab.session })
    ),
    fieldPopupChild: popupChild,
    textAssist,
    activeDescendantElement,
    getSearchBoxTextSpans: scanSearchBoxTextSpans,
    createSkeleton: scrollContainer => h(SkeletonGrid, {
      aspectRatios: favoriteAspectRatioRecorder.aspectRatios,
      layout: favoritesPreferences.grid.layout,
      columnCount: favoritesPreferences.grid.columnCount,
      count: favoritesPreferences.pagination.pageSize.peek(),
      scrollContainer, sizeObserver, scheduler
    }),
    createGrid: scrollContainer => composePostGrid<Favorite>({
      posts: favoritesTab.session.pageFavorites,
      changed: mergeOccurrences<MediaItem>(favoritesService.hydrated, mediaResolver.corrected),
      pinnedPostIds,
      readMedia: favorite => mediaResolver.readMedia(favorite.id) ?? favorite.media,
      readAspectRatio: favorite => favorite.aspectRatio,
      virtualGridHandle: favoritesTab.virtualGridHandle,
      scrollContainer, sizeObserver, scheduler, visibilityObserver, remoteMedia, thumbnailLoader, paused,
      thumbnailQuality: favoritesPreferences.grid.thumbnailQuality,
      gridSettings: favoritesPreferences.grid,
      readTileFields: favorite => ({
        actions: [
          h(TileHeart, {
            favorited: computed(() => favoritesService.isFavorited(favorite.id)),
            tileHeartVisibility: favoritesPreferences.grid.tileHeartVisibility,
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
      }
    }),
    searchElsewhere: query => navigator.open(remotePages.searchUrl(query))
  });
}
