import { FavoritesPostGridDependencies, composeFavoritesPostGrid } from "@/core/app/favorites/desktop/search_panel/post_grid/favorites_post_grid_composer";
import { Readable, computed } from "@/core/utils/reactive/signal";
import { TAG_CATEGORY_DEFINITIONS, TagCategory } from "@/core/domain/tag/tag_category";
import { CountToggleButton } from "@/core/ui/components/desktop/count_toggle_button/count_toggle_button";
import { Favorite } from "@/core/features/favorites/favorite";
import { FavoriteAspectRatioRecorder } from "@/core/features/favorites/favorite_aspect_ratio_recorder";
import { FavoritesCommand } from "@/core/app/favorites/desktop/commands/favorites_command";
import { FavoritesPreferences } from "@/core/app/favorites/desktop/favorites_preferences";
import { FavoritesSearchOptions } from "@/core/features/favorites/search/favorites_search_options";
import { FavoritesSearchPanel } from "@/core/app/favorites/desktop/search_panel/favorites_search_panel";
import { FavoritesService } from "@/core/features/favorites/favorites_service";
import { FavoritesTab } from "@/core/app/favorites/workspace/favorites_tab";
import { FavoritesTabView } from "@/core/app/favorites/workspace/favorites_tab_view";
import { KeyBindings } from "@/core/ui/key_bindings/key_bindings";
import { MediaResolver } from "@/core/domain/media/media_resolver";
import { Navigator } from "@/core/boundary/ports/navigator/navigator";
import { PostActions } from "@/core/features/post_actions/post_actions";
import { RemotePages } from "@/core/boundary/ports/remote_pages/remote_pages";
import { Scheduler } from "@/core/utils/time/scheduler";
import { ScrollScrubber } from "@/core/ui/components/desktop/scroll_scrubber/scroll_scrubber";
import { SearchHistory } from "@/core/utils/collection/search_history";
import { SizeObserver } from "@/core/boundary/ports/size_observer/size_observer";
import { SkeletonGrid } from "@/core/ui/post_grid/skeleton_grid";
import { SnippetLibrary } from "@/core/features/snippets/snippet_library";
import { StoredValue } from "@/core/utils/storage/stored_value";
import { SwitchedView } from "@/core/ui/components/shared/switched_view/switched_view";
import { TagCategoryLibrary } from "@/core/features/tag_categories/tag_category_library";
import { VirtualGridHandle } from "@/core/ui/virtual_grid/virtual_grid_handle";
import { VirtualGridPager } from "@/core/ui/virtual_grid/virtual_grid_pager";
import { VisibilityObserver } from "@/core/boundary/ports/visibility_observer/visibility_observer";
import { composeFavoritesSearchOptionsRow } from "@/core/app/favorites/desktop/search_panel/search_options/favorites_search_options_row_composer";
import { composeFavoritesTermGroupGrid } from "@/core/app/favorites/desktop/search_panel/term_group/favorites_term_group_grid_composer";
import { composeFavoritesTermGroupSkeleton } from "@/core/app/favorites/desktop/search_panel/term_group/favorites_term_group_skeleton_composer";
import { createFavoritesAutocomplete } from "@/core/app/favorites/desktop/autocomplete/favorites_autocomplete";
import { describeCount } from "@/core/utils/string/string_utilities";
import { formatCommandTitle } from "@/core/ui/key_bindings/command_title_formatter";
import { h } from "@/core/ui/h/h";
import { scanSearchBoxTextSpans } from "@/core/app/shared/search_box_text_span_scanner";

export interface FavoritesSearchPanelConfiguration {
  readonly userOwnsFavorites: boolean;
}

export interface FavoritesSearchPanelDependencies {
  favoritesService: Pick<
    FavoritesService,
    "loadState" | "searchable" | "tagCategoryGroupable" | "hydrated" | "getTagsStartingWith" | "countFavoritesWithTag" | "isFavorited" | "actions"
    | "groupFavoritesByTag"
  >;
  favoritesGridPreferences: FavoritesPreferences["grid"];
  favoritesSearchOptionsVisible: StoredValue<boolean>;
  keyBindings: Readable<Pick<KeyBindings<FavoritesCommand>, "toggleSearchOptions">>;
  searchHistory: Pick<SearchHistory, "submittedQueries" | "record">;
  favoriteAspectRatioRecorder: Pick<FavoriteAspectRatioRecorder, "aspectRatios">;
  visibilityObserver: VisibilityObserver;
  sizeObserver: SizeObserver;
  thumbnailLoader: FavoritesPostGridDependencies["thumbnailLoader"];
  paused: Readable<boolean>;
  remoteMedia: FavoritesPostGridDependencies["remoteMedia"];
  remotePages: Pick<RemotePages, "postUrl" | "searchUrl" | "wikiUrl">;
  navigator: Pick<Navigator, "open">;
  openLightbox: (favorite: Favorite) => boolean;
  openSplitViewTab: (favoritesSearchOptions: FavoritesSearchOptions, favoritesTabView: FavoritesTabView) => void;
  openActiveTab: (favoritesSearchOptions: FavoritesSearchOptions, favoritesTabView: FavoritesTabView) => void;
  searchInMatchingTab: (query: string) => void;
  copyText: (text: string, message: string) => void;
  prefetchLightbox: (favorite: Favorite) => void;
  cancelLightboxPrefetch: () => void;
  postActions: Pick<PostActions, "openOriginal" | "openPostPage" | "download" | "copyId">;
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
    favoritesService, favoritesGridPreferences, favoritesSearchOptionsVisible, keyBindings, searchHistory, favoriteAspectRatioRecorder,
    visibilityObserver, sizeObserver, thumbnailLoader, paused, remoteMedia, remotePages, navigator,
    openLightbox, openSplitViewTab, openActiveTab, searchInMatchingTab, copyText, prefetchLightbox,
    cancelLightboxPrefetch, postActions, snippetLibrary, tagCategoryLibrary, mediaResolver, scheduler, pinnedPostIds
  } = dependencies;
  const { textAssist, activeDescendantElement, popupChild } = createFavoritesAutocomplete({ showsKeyHints: true }, {
    favoritesService, snippetLibrary, tagCategoryLibrary, navigator
  });
  const { changedSearchOptionCount, matchedFavorites } = favoritesTab.search;
  const { virtualGridHandle, virtualGridPager, groupedTagCategory } = favoritesTab;
  const groupedVirtualGridHandle = new VirtualGridHandle();
  const termGroups = computed(() => {
    const tagCategory = groupedTagCategory.value;
    return tagCategory === undefined ? [] : favoritesService.groupFavoritesByTag(tagCategory, matchedFavorites.value);
  });
  return h(FavoritesSearchPanel, {
    favoritesService,
    favoritesSearch: favoritesTab.search,
    isGrouped: favoritesTab.isGrouped,
    countDescription: computed(() => describeSearchCount(matchedFavorites.value.length, termGroups.value.length, groupedTagCategory.value)),
    submittedQueries: searchHistory.submittedQueries,
    submit: query => {
      favoritesTab.search.submit(query);
      searchHistory.record(query);
    },
    focusSearch: favoritesTab.focusSearch,
    appendToSearch: favoritesTab.appendToSearch,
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
      composeFavoritesSearchOptionsRow({ userOwnsFavorites: configuration.userOwnsFavorites }, {
        favoritesSearch: favoritesTab.search, favoritesTab
      })
    ),
    scrubberChild: h(SwitchedView<boolean>, {
      value: favoritesTab.isGrouped,
      render: isGrouped => (isGrouped ? createScrubber(groupedVirtualGridHandle) : createScrubber(
        virtualGridHandle,
        scrollFraction => describeScrollPosition(virtualGridHandle.findIndexAtFraction(scrollFraction), virtualGridPager)
      ))
    }),
    fieldPopupChild: popupChild,
    textAssist,
    activeDescendantElement,
    getSearchBoxTextSpans: scanSearchBoxTextSpans,
    createSkeleton: scrollContainer => h(SwitchedView<boolean>, {
      value: favoritesTab.isGrouped,
      render: isGrouped => (isGrouped ? composeFavoritesTermGroupSkeleton({
        columnCount: favoritesGridPreferences.columnCount, scrollContainer, sizeObserver, scheduler
      }) : h(SkeletonGrid, {
        aspectRatios: favoriteAspectRatioRecorder.aspectRatios,
        layout: favoritesGridPreferences.layout,
        columnCount: favoritesGridPreferences.columnCount,
        scrollContainer, sizeObserver, scheduler
      }))
    }),
    createGrid: scrollContainer => h(SwitchedView<TagCategory | undefined>, {
      value: groupedTagCategory,
      render: tagCategory => (tagCategory === undefined ? createPostGrid(scrollContainer) : createTermGroupGrid(scrollContainer, tagCategory))
    }),
    searchElsewhere: query => navigator.open(remotePages.searchUrl(query))
  });

  function createScrubber(
    shownVirtualGridHandle: Pick<VirtualGridHandle, "isScrollable" | "scrollFraction" | "scrollToFraction">,
    readLabel?: (scrollFraction: number) => string
  ): HTMLElement {
    return h(
      "div",
      { hidden: computed(() => !shownVirtualGridHandle.isScrollable.value) },
      h(ScrollScrubber, {
        label: "Scroll Position",
        scrollFraction: shownVirtualGridHandle.scrollFraction,
        readLabel,
        scrollToFraction: scrollFraction => shownVirtualGridHandle.scrollToFraction(scrollFraction),
        scheduler
      })
    );
  }

  function createTermGroupGrid(scrollContainer: Element, tagCategory: TagCategory): HTMLElement {
    return composeFavoritesTermGroupGrid({ tagCategory }, {
      favoritesSearch: favoritesTab.search, termGroups, groupSortKey: favoritesTab.groupSortKey, isGroupSortAscending: favoritesTab.isGroupSortAscending,
      favoritesService, favoritesGridPreferences, mediaResolver, remotePages, navigator, openSplitViewTab, openActiveTab, searchInMatchingTab, copyText,
      groupedVirtualGridHandle, scrollContainer, sizeObserver, scheduler, visibilityObserver, remoteMedia, thumbnailLoader, paused
    });
  }

  function createPostGrid(scrollContainer: Element): HTMLElement {
    return composeFavoritesPostGrid({
      favoritesSearch: favoritesTab.search, virtualGridHandle, appendToSearch: favoritesTab.appendToSearch,
      favoritesService, favoritesGridPreferences, pinnedPostIds, mediaResolver, remotePages, tagCategoryLibrary, postActions,
      openLightbox, prefetchLightbox, cancelLightboxPrefetch, searchInMatchingTab,
      scrollContainer, sizeObserver, scheduler, visibilityObserver, remoteMedia, thumbnailLoader, paused
    });
  }
}

function describeSearchCount(postCount: number, termGroupCount: number, groupedTagCategory: TagCategory | undefined): string {
  if (groupedTagCategory === undefined) {
    return describeCount(postCount, { one: "result", other: "results" });
  }
  const { label, pluralLabel } = TAG_CATEGORY_DEFINITIONS[groupedTagCategory];
  const termGroupForms = { one: label.toLowerCase(), other: pluralLabel.toLowerCase() };
  return `${describeCount(termGroupCount, termGroupForms)} · ${describeCount(postCount, { one: "post", other: "posts" })}`;
}

function describeScrollPosition(index: number, virtualGridPager: Pick<VirtualGridPager, "readPageNumber">): string {
  return `Page ${virtualGridPager.readPageNumber(index).toLocaleString()}`;
}
