import { Autocomplete, DEFAULT_AUTOCOMPLETE_CONFIGURATION } from "@/core/features/autocomplete/autocomplete";
import { DEFAULT_TAG_SUGGESTER_CONFIGURATION, TagSuggester } from "@/core/features/autocomplete/tag_suggester";
import { Readable, Signal, computed } from "@/core/utils/reactive/signal";
import { AccessoryKey } from "@/core/ui/components/mobile/accessory_key/accessory_key";
import { BackStack } from "@/core/ui/back_stack/back_stack";
import { FavoritesService } from "@/core/features/favorites/favorites_service";
import { FavoritesWorkspace } from "@/core/app/favorites/workspace/favorites_workspace";
import { MetatagSuggester } from "@/core/features/autocomplete/metatag_suggester";
import { MobileSearchBar } from "@/core/app/shared/search_editor/mobile_search_bar";
import { MobileSearchInput } from "@/core/app/shared/search_editor/mobile_search_input";
import { MobileSearchPage } from "@/core/app/shared/search_editor/mobile_search_page";
import { MobileSuggestionList } from "@/core/app/shared/search_editor/mobile_suggestion_list";
import { Occurrence } from "@/core/utils/reactive/occurrence";
import { RecentSearchList } from "@/core/app/shared/search_editor/recent_search_list";
import { SearchHistory } from "@/core/utils/collection/search_history";
import { SizeObserver } from "@/core/boundary/ports/size_observer/size_observer";
import { TagCategory } from "@/core/domain/tag/tag_category";
import { TagCategoryLibrary } from "@/core/features/tag_categories/tag_category_library";
import { h } from "@/core/ui/h/h";
import { onCleanup } from "@/core/utils/reactive/scope";
import { scanSearchBoxTextSpans } from "@/core/app/shared/search_box_text_span_scanner";

const LABEL = "Search Favorites";
const RECENT_SEARCH_COUNT = 8;
const BAR_MAX_LINE_COUNT = 4;

export interface MobileFavoritesSearchBarDependencies {
  favoritesWorkspace: Pick<FavoritesWorkspace, "activeFavoritesSearch" | "searchInNewTab">;
  favoritesService: Pick<FavoritesService, "getTagsStartingWith" | "countFavoritesWithTag">;
  tagCategoryLibrary: Pick<TagCategoryLibrary, "get">;
  searchHistory: Pick<SearchHistory, "submittedQueries" | "record">;
  backStack: Pick<BackStack, "push" | "replace" | "back">;
  sizeObserver: SizeObserver;
  newSearchRequests: Occurrence<void>;
  searchSyntaxOpen: Readable<boolean>;
  openSearchSyntax: () => void;
}

export function composeMobileFavoritesSearchBar(dependencies: MobileFavoritesSearchBarDependencies): HTMLElement {
  const { favoritesWorkspace, favoritesService, tagCategoryLibrary, searchHistory, backStack, sizeObserver, newSearchRequests } = dependencies;
  const { searchSyntaxOpen, openSearchSyntax } = dependencies;
  const typing = new Signal(false);
  let isComposingNewSearch = false;
  const searchPageOpen = new Signal(false);
  const text = new Signal("");
  const textEmpty = computed(() => text.value.trim() === "");
  const recentQueries = computed(() => searchHistory.submittedQueries.value.slice(0, RECENT_SEARCH_COUNT));
  const createAutocomplete = (): Autocomplete => new Autocomplete(DEFAULT_AUTOCOMPLETE_CONFIGURATION, {
    suggesters: [
      new MetatagSuggester(),
      new TagSuggester(DEFAULT_TAG_SUGGESTER_CONFIGURATION, {
        getTagsStartingWith: favoritesService.getTagsStartingWith,
        countPostsWithTag: favoritesService.countFavoritesWithTag,
        getTagCategory: (tagName): TagCategory | undefined => tagCategoryLibrary.get(tagName)
      })
    ]
  });
  const barAutocomplete = createAutocomplete();
  const pageAutocomplete = createAutocomplete();
  const renderSyntaxKeysEndChild = (keepTextSelection: () => void): HTMLElement => h(AccessoryKey, {
    glyph: "?",
    label: "Search Syntax",
    tone: "muted",
    onClick: () => {
      keepTextSelection();
      openSearchSyntax();
    }
  });
  const createSearch = (layerCount: number) => (query: string): void => {
    if (isComposingNewSearch) {
      favoritesWorkspace.searchInNewTab(query);
    } else {
      favoritesWorkspace.activeFavoritesSearch.peek().submit(query);
    }
    searchHistory.record(query);
    backStack.back(layerCount);
  };
  const stopTyping = (): void => {
    typing.value = false;
    isComposingNewSearch = false;
    barAutocomplete.close();
  };
  const barSearch = createSearch(1);
  const pageSearch = createSearch(2);
  const createPanel = (autocomplete: Autocomplete, search: (query: string) => void): Node => h("div", {
    hidden: computed(() => (textEmpty.value ? recentQueries.value.length === 0 : autocomplete.suggestions.value.length === 0))
  }, [
    h("div", { hidden: computed(() => !textEmpty.value) }, h(RecentSearchList, {
      queries: recentQueries,
      getTextSpans: scanSearchBoxTextSpans,
      search,
      fill: query => {
        text.value = `${query} `;
      }
    })),
    h("div", { hidden: textEmpty }, h(MobileSuggestionList, {
      suggestions: autocomplete.suggestions,
      highlightedIndex: autocomplete.highlightedIndex,
      onAccept: autocomplete.accept
    }))
  ]);
  const editing: Readable<boolean> = computed(() => typing.value && !searchPageOpen.value && !searchSyntaxOpen.value);

  onCleanup(newSearchRequests.on(() => {
    text.value = "";
    isComposingNewSearch = true;
    typing.value = true;
    backStack.replace(stopTyping);
  }));
  return h(MobileSearchBar, {
    label: LABEL,
    query: computed(() => favoritesWorkspace.activeFavoritesSearch.value.query.value),
    text,
    typing,
    searchPage: h(MobileSearchPage, {
      open: searchPageOpen,
      searchInput: h(MobileSearchInput, {
        label: LABEL,
        placement: "page",
        editing: computed(() => searchPageOpen.value && !searchSyntaxOpen.value),
        text,
        panel: createPanel(pageAutocomplete, pageSearch),
        textAssist: pageAutocomplete,
        maxLineCount: Infinity,
        getTextSpans: scanSearchBoxTextSpans,
        search: pageSearch,
        renderSyntaxKeysEndChild
      }),
      search: () => pageSearch(text.peek()),
      close: () => backStack.back()
    }),
    renderSearchInput: ({ fieldStartChild, fieldEndChild, onOverflowChange }) => h(MobileSearchInput, {
      label: LABEL,
      placement: "bar",
      editing,
      text,
      panel: createPanel(barAutocomplete, barSearch),
      textAssist: barAutocomplete,
      maxLineCount: BAR_MAX_LINE_COUNT,
      getTextSpans: scanSearchBoxTextSpans,
      fieldStartChild,
      fieldEndChild,
      onOverflowChange,
      search: barSearch,
      renderSyntaxKeysEndChild
    }),
    textAssist: barAutocomplete,
    sizeObserver,
    getTextSpans: scanSearchBoxTextSpans,
    startTyping: () => {
      text.value = favoritesWorkspace.activeFavoritesSearch.peek().query.peek();
      typing.value = true;
      backStack.push(stopTyping);
    },
    stopTyping: () => backStack.back(),
    openSearchPage: () => {
      searchPageOpen.value = true;
      backStack.push(() => {
        searchPageOpen.value = false;
        pageAutocomplete.close();
      });
    },
    search: barSearch
  });
}
