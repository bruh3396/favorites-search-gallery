import { Readable, computed } from "@/core/utils/reactive/signal";
import { AppPreferences } from "@/core/app/storage/app_preferences";
import { CountToggleButton } from "@/core/ui/components/count_toggle_button/count_toggle_button";
import { Favorite } from "@/core/features/favorites/favorite";
import { FavoriteSizeRecorder } from "@/core/features/favorites/search_panel/favorite_size_recorder";
import { FavoritesCommand } from "@/core/app/favorites/commands/favorites_command";
import { FavoritesSearchPanel } from "@/core/app/favorites/search_panel/favorites_search_panel";
import { FavoritesService } from "@/core/features/favorites/favorites_service";
import { FavoritesTab } from "@/core/features/favorites/workspace/favorites_tab";
import { ImageLoaderService } from "@/core/ui/post_grid/tile/image_loading/image_loader_service";
import { KeyBindings } from "@/core/ui/key_bindings/key_bindings";
import { LegacyPostGrid } from "@/core/ui/post_grid/legacy/legacy_post_grid";
import { MediaItem } from "@/core/domain/media/media_item";
import { MediaResolver } from "@/core/features/media/media_resolver";
import { Navigator } from "@/core/boundary/ports/navigator/navigator";
import { PostActions } from "@/core/features/post_actions/post_actions";
import { RemotePages } from "@/core/boundary/ports/remote_pages/remote_pages";
import { SearchHistory } from "@/core/utils/collection/search_history";
import { SizeObserver } from "@/core/boundary/ports/size_observer/size_observer";
import { SkeletonGrid } from "@/core/ui/post_grid/skeleton_grid";
import { SnippetLibrary } from "@/core/features/snippets/snippet_library";
import { StoredValue } from "@/core/utils/storage/stored_value";
import { TagCategoryLibrary } from "@/core/features/tag_categories/tag_category_library";
import { Tile } from "@/core/ui/post_grid/tile/tile";
import { TileHeart } from "@/core/ui/post_grid/tile/tile_heart";
import { Viewport } from "@/core/boundary/ports/viewport/viewport";
import { VisibilityObserver } from "@/core/boundary/ports/visibility_observer/visibility_observer";
import { composeFavoritesSearchOptionsRow } from "@/core/app/favorites/search_options/favorites_search_options_row_composer";
import { createFavoritesAutocomplete } from "@/core/app/favorites/autocomplete/favorites_autocomplete";
import { formatCommandTitle } from "@/core/ui/key_bindings/command_title_formatter";
import { h } from "@/core/ui/h/h";
import { mergeOccurrences } from "@/core/utils/reactive/occurrence_merger";
import { readFavoriteSize } from "@/core/features/favorites/favorite_size_reader";
import { readObjectFit } from "@/core/ui/post_grid/object_fit_reader";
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
  favoriteSizeRecorder: Pick<FavoriteSizeRecorder, "sizes">;
  viewport: Pick<Viewport, "readDevicePixelRatio">;
  visibilityObserver: VisibilityObserver;
  sizeObserver: SizeObserver;
  imageLoaderService: Pick<ImageLoaderService, "resolvePreviewUrl" | "createLoader" | "oversample">;
  remotePages: Pick<RemotePages, "postUrl" | "searchUrl">;
  navigator: Pick<Navigator, "open">;
  openLightbox: (favorite: Favorite) => boolean;
  postActions: Pick<PostActions, "openOriginal">;
  snippetLibrary: Pick<SnippetLibrary, "snippets" | "recordUse">;
  tagCategoryLibrary: Pick<TagCategoryLibrary, "get">;
  mediaResolver: Pick<MediaResolver, "corrected" | "readMedia">;
}

export function composeFavoritesSearchPanel(
  favoritesTab: FavoritesTab,
  configuration: FavoritesSearchPanelConfiguration,
  dependencies: FavoritesSearchPanelDependencies
): HTMLElement {
  const {
    favoritesService, favoritesPreferences, favoritesSearchOptionsVisible, keyBindings, searchHistory, favoriteSizeRecorder,
    viewport, visibilityObserver, sizeObserver, imageLoaderService, remotePages, navigator, openLightbox, postActions, snippetLibrary,
    tagCategoryLibrary, mediaResolver
  } = dependencies;
  const { textAssist, activeDescendantElement, popupChild } = createFavoritesAutocomplete({
    favoritesService, snippetLibrary, tagCategoryLibrary, navigator
  });
  const { changedSearchOptionCount } = favoritesTab.session;
  const objectFit = computed(() => readObjectFit(favoritesPreferences.grid.layout.value));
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
    skeleton: h(SkeletonGrid, {
      sizes: favoriteSizeRecorder.sizes,
      layout: favoritesPreferences.grid.layout,
      columnCount: favoritesPreferences.grid.columnCount,
      count: favoritesPreferences.pagination.pageSize.peek()
    }),
    createGrid: scrollContainer => h(LegacyPostGrid<Favorite>, {
      posts: favoritesTab.session.pageFavorites,
      changed: mergeOccurrences<MediaItem>(favoritesService.hydrated, mediaResolver.corrected),
      tileLocator: favoritesTab.tileLocator,
      settings: favoritesPreferences.grid,
      readSize: readFavoriteSize,
      sizeObserver,
      createTile: (favorite, tileSize) => h(Tile, {
        mediaItem: { id: favorite.id, media: mediaResolver.readMedia(favorite.id) ?? favorite.media },
        size: readFavoriteSize(favorite),
        tileSize,
        objectFit,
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
        viewport, visibilityObserver, scrollContainer, imageLoaderService,
        href: remotePages.postUrl(favorite.id),
        onPlainClick: () => openLightbox(favorite),
        onCtrlClick: () => postActions.openOriginal(favorite)
      })
    }),
    searchElsewhere: query => navigator.open(remotePages.searchUrl(query))
  });
}
