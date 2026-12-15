import { DEFAULT_FAVORITES_SEARCH_OPTIONS, FavoritesSearchOptions } from "@/core/features/favorites/search/favorites_search_options";
import { DEFAULT_FAVORITES_TAB_VIEW, FavoritesTabView } from "@/core/app/favorites/workspace/favorites_tab_view";
import { Readable, Signal, computed } from "@/core/utils/reactive/signal";
import { TAG_CATEGORY_DEFINITIONS, TagCategory } from "@/core/domain/tag/tag_category";
import { VirtualGrid, VirtualGridProps } from "@/core/ui/virtual_grid/virtual_grid";
import { Favorite } from "@/core/features/favorites/favorite";
import { FavoritesPreferences } from "@/core/app/favorites/desktop/favorites_preferences";
import { FavoritesSearch } from "@/core/features/favorites/search/favorites_search";
import { FavoritesService } from "@/core/features/favorites/favorites_service";
import { GROUPABLE_TAG_CATEGORIES } from "@/core/app/favorites/workspace/groupable_tag_categories";
import { Media } from "@/core/domain/media/media";
import { MediaResolver } from "@/core/domain/media/media_resolver";
import { Navigator } from "@/core/boundary/ports/navigator/navigator";
import { ObjectFit } from "@/core/utils/geometry/object_fit";
import { RemoteMedia } from "@/core/boundary/ports/remote_media/remote_media";
import { RemotePages } from "@/core/boundary/ports/remote_pages/remote_pages";
import { TERM_GROUP_ASPECT_RATIO } from "@/core/app/favorites/desktop/search_panel/term_group/term_group_aspect_ratio";
import { TermGroup } from "@/core/domain/search/engines/term_group";
import { TermGroupCell } from "@/core/app/favorites/desktop/search_panel/term_group/term_group_cell";
import { TermGroupSortKey } from "@/core/app/favorites/workspace/term_group_sort_key";
import { ThumbnailLoader } from "@/core/features/thumbnails/thumbnail_loader";
import { Tile } from "@/core/ui/post_grid/tile/tile";
import { VisibilityObserver } from "@/core/boundary/ports/visibility_observer/visibility_observer";
import { computeMasonryLayout } from "@/core/ui/virtual_grid/layout/masonry_layout_computer";
import { createTileThumbnailBinding } from "@/core/features/thumbnails/tile_thumbnail_binding";
import { h } from "@/core/ui/h/h";
import { narrowFavoritesSearchOptions } from "@/core/features/favorites/search/favorites_search_options_narrower";
import { prefetchThumbnails } from "@/core/features/thumbnails/thumbnail_prefetcher";
import { readPostGridGap } from "@/core/ui/post_grid/post_grid_gap_reader";
import { sortTermGroups } from "@/core/app/favorites/desktop/search_panel/term_group/term_group_sorter";

export interface FavoritesTermGroupGridConfiguration {
  readonly tagCategory: TagCategory;
}

export interface FavoritesTermGroupGridDependencies extends Pick<VirtualGridProps<TermGroup<Favorite>>, "scrollContainer" | "sizeObserver" | "scheduler"> {
  groupedVirtualGridHandle: VirtualGridProps<TermGroup<Favorite>>["handle"];
  favoritesSearch: Pick<FavoritesSearch, "query" | "options" | "updateOptions">;
  termGroups: Readable<readonly TermGroup<Favorite>[]>;
  groupSortKey: Readable<TermGroupSortKey>;
  isGroupSortAscending: Readable<boolean>;
  favoritesService: Pick<FavoritesService, "countFavoritesWithTag">;
  favoritesGridPreferences: Pick<FavoritesPreferences["grid"], "thumbnailQuality" | "columnCount">;
  mediaResolver: Pick<MediaResolver, "readMedia">;
  remotePages: Pick<RemotePages, "searchUrl" | "wikiUrl">;
  navigator: Pick<Navigator, "open">;
  visibilityObserver: VisibilityObserver;
  remoteMedia: Pick<RemoteMedia, "resolvePreviewUrl">;
  thumbnailLoader: Pick<ThumbnailLoader, "load" | "prefetch">;
  paused: Readable<boolean>;
  openSplitViewTab: (favoritesSearchOptions: FavoritesSearchOptions, favoritesTabView: FavoritesTabView) => void;
  openActiveTab: (favoritesSearchOptions: FavoritesSearchOptions, favoritesTabView: FavoritesTabView) => void;
  searchInMatchingTab: (query: string) => void;
  copyText: (text: string, message: string) => void;
}

export function composeFavoritesTermGroupGrid(
  configuration: FavoritesTermGroupGridConfiguration,
  dependencies: FavoritesTermGroupGridDependencies
): HTMLElement {
  const { tagCategory } = configuration;
  const {
    favoritesSearch, termGroups, groupSortKey, isGroupSortAscending, favoritesService, favoritesGridPreferences, mediaResolver, remotePages, navigator,
    openSplitViewTab, openActiveTab, searchInMatchingTab, copyText,
    groupedVirtualGridHandle, scrollContainer, sizeObserver, scheduler, visibilityObserver, remoteMedia, thumbnailLoader, paused
  } = dependencies;
  const { thumbnailQuality, columnCount } = favoritesGridPreferences;
  const objectFit = new Signal<ObjectFit>("contain");
  const { observeActive, resolvePlaceholderUrl, bindThumbnail } = createTileThumbnailBinding({
    visibilityObserver, scrollContainer, remoteMedia, thumbnailLoader, thumbnailQuality, paused
  });
  const readMedia = (favorite: Favorite): Media => mediaResolver.readMedia(favorite.id) ?? favorite.media;
  const searchUrlWith = (term: string): string => remotePages.searchUrl(`${favoritesSearch.query.peek()} ${term}`.trim());
  const virtualGrid = h(VirtualGrid<TermGroup<Favorite>>, {
    values: computed(() => sortTermGroups(termGroups.value, { groupSortKey: groupSortKey.value, isGroupSortAscending: isGroupSortAscending.value })),
    readKey: ({ term, count, representativeDoc: favorite }) => `${term} ${count} ${favorite.id}`,
    readAspectRatios: currentTermGroups => new Float64Array(currentTermGroups.length).fill(TERM_GROUP_ASPECT_RATIO),
    computeLayout: computed(() => computeMasonryLayout),
    columnCount,
    readGap: readPostGridGap,
    pinnedKeys: new Signal<ReadonlySet<string>>(new Set()),
    scrollContainer, sizeObserver, scheduler,
    handle: groupedVirtualGridHandle,
    createCell: ({ term, count, representativeDoc: favorite }, tileSize) => h(TermGroupCell, {
      term,
      count,
      tile: h(Tile, {
        media: new Signal(readMedia(favorite)), aspectRatio: undefined, tileSize, objectFit, actions: [],
        href: searchUrlWith(term),
        onPlainClick: (): boolean => {
          openSplitViewTab(narrowFavoritesSearchOptions(favoritesSearch.options.peek(), [term]), DEFAULT_FAVORITES_TAB_VIEW);
          return true;
        },
        observeActive, resolvePlaceholderUrl, bindThumbnail
      })
    }),
    prefetch: prefetchCells => prefetchThumbnails(prefetchCells, {
      readMedia: termGroup => readMedia(termGroup.representativeDoc), objectFit, columnCount, thumbnailQuality, thumbnailLoader
    }),
    readMenuHeading: ({ term }) => term,
    listMenuItems: ({ term, count }) => {
      const narrowedFavoritesSearchOptions = narrowFavoritesSearchOptions(favoritesSearch.options.peek(), [term]);
      return [
        {
          label: "Open in Split View", icon: "columns2", count,
          onChoose: (): void => openSplitViewTab(narrowedFavoritesSearchOptions, DEFAULT_FAVORITES_TAB_VIEW)
        },
        { label: "Open in New Tab", icon: "add", onChoose: (): void => openActiveTab(narrowedFavoritesSearchOptions, DEFAULT_FAVORITES_TAB_VIEW) },
        {
          label: "Exclude From This Tab", icon: "subtract",
          onChoose: (): void => favoritesSearch.updateOptions(narrowFavoritesSearchOptions(favoritesSearch.options.peek(), [`-${term}`]))
        },
        {
          label: "Search", icon: "search", count: favoritesService.countFavoritesWithTag(term), startsGroup: true,
          onChoose: (): void => searchInMatchingTab(term)
        },
        ...GROUPABLE_TAG_CATEGORIES.map(groupedTagCategory => ({
          label: TAG_CATEGORY_DEFINITIONS[groupedTagCategory].pluralLabel, icon: "layoutGrid" as const,
          onChoose: (): void => openActiveTab({ ...DEFAULT_FAVORITES_SEARCH_OPTIONS, query: term }, { ...DEFAULT_FAVORITES_TAB_VIEW, groupedTagCategory })
        })),
        { label: "Copy", icon: "copy", startsGroup: true, onChoose: (): void => copyText(term, `Copied ${term}`) },
        { label: "Search Rule34", icon: "search", shortcut: "Middle", startsGroup: true, onChoose: (): void => navigator.open(searchUrlWith(term)) },
        { label: "Rule34 Wiki", icon: "fileText", onChoose: (): void => navigator.open(remotePages.wikiUrl(term)) }
      ];
    }
  });

  virtualGrid.dataset.tagCategory = tagCategory;
  return virtualGrid;
}
