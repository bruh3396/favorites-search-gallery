import { Autocomplete, DEFAULT_AUTOCOMPLETE_CONFIGURATION } from "@/core/features/autocomplete/autocomplete";
import { RemoteTagSuggester, RemoteTagSuggesterConfiguration, RemoteTagSuggesterDependencies } from "@/core/features/autocomplete/remote_tag_suggester";
import { Signal, computed } from "@/core/utils/reactive/signal";
import { BackStack } from "@/core/ui/back_stack/back_stack";
import { MetatagSuggester } from "@/core/features/autocomplete/metatag_suggester";
import { MobileSearchBar } from "@/core/app/shared/search_editor/mobile_search_bar";
import { MobileSearchInput } from "@/core/app/shared/search_editor/mobile_search_input";
import { MobileSearchPage } from "@/core/app/shared/search_editor/mobile_search_page";
import { MobileSuggestionList } from "@/core/app/shared/search_editor/mobile_suggestion_list";
import { Navigator } from "@/core/boundary/ports/navigator/navigator";
import { RecentSearchList } from "@/core/app/shared/search_editor/recent_search_list";
import { RemotePages } from "@/core/boundary/ports/remote_pages/remote_pages";
import { SearchHistory } from "@/core/utils/collection/search_history";
import { SizeObserver } from "@/core/boundary/ports/size_observer/size_observer";
import { h } from "@/core/ui/h/h";
import { scanSearchBoxTextSpans } from "@/core/app/shared/search_box_text_span_scanner";

const LABEL = "Search Posts";
const RECENT_SEARCH_COUNT = 8;
const BAR_MAX_LINE_COUNT = 4;
const REMOTE_TAG_SUGGESTER_CONFIGURATION: RemoteTagSuggesterConfiguration = { delay: 0, maxSuggestionCount: 10 };

export interface MobilePostListSearchBarConfiguration {
  readonly searchQuery: string;
}

export interface MobilePostListSearchBarDependencies {
  remoteTagSuggestions: RemoteTagSuggesterDependencies["remoteTagSuggestions"];
  scheduler: RemoteTagSuggesterDependencies["scheduler"];
  searchHistory: Pick<SearchHistory, "submittedQueries" | "record">;
  remotePages: Pick<RemotePages, "searchUrl">;
  navigator: Pick<Navigator, "navigate">;
  backStack: Pick<BackStack, "push" | "back">;
  sizeObserver: SizeObserver;
}

export function composeMobilePostListSearchBar(
  configuration: MobilePostListSearchBarConfiguration,
  dependencies: MobilePostListSearchBarDependencies
): HTMLElement {
  const { searchQuery } = configuration;
  const { remoteTagSuggestions, scheduler, searchHistory, remotePages, navigator, backStack, sizeObserver } = dependencies;
  const typing = new Signal(false);
  const searchPageOpen = new Signal(false);
  const text = new Signal("");
  const textEmpty = computed(() => text.value.trim() === "");
  const recentQueries = computed(() => searchHistory.submittedQueries.value.slice(0, RECENT_SEARCH_COUNT));
  const createAutocomplete = (): Autocomplete => new Autocomplete(DEFAULT_AUTOCOMPLETE_CONFIGURATION, {
    suggesters: [new MetatagSuggester(), new RemoteTagSuggester(REMOTE_TAG_SUGGESTER_CONFIGURATION, { remoteTagSuggestions, scheduler })]
  });
  const barAutocomplete = createAutocomplete();
  const pageAutocomplete = createAutocomplete();
  const search = (query: string): void => {
    searchHistory.record(query);
    navigator.navigate(remotePages.searchUrl(query));
  };
  const stopTyping = (): void => {
    typing.value = false;
    barAutocomplete.close();
  };
  const createPanel = (autocomplete: Autocomplete): Node => h("div", {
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
  return h(MobileSearchBar, {
    label: LABEL,
    query: new Signal(searchQuery),
    text,
    typing,
    searchPage: h(MobileSearchPage, {
      open: searchPageOpen,
      searchInput: h(MobileSearchInput, {
        label: LABEL,
        placement: "page",
        editing: searchPageOpen,
        text,
        panel: createPanel(pageAutocomplete),
        textAssist: pageAutocomplete,
        maxLineCount: Infinity,
        getTextSpans: scanSearchBoxTextSpans,
        search
      }),
      search: () => search(text.peek()),
      close: () => backStack.back()
    }),
    renderSearchInput: ({ fieldStartChild, fieldEndChild, onOverflowChange }) => h(MobileSearchInput, {
      label: LABEL,
      placement: "bar",
      editing: computed(() => typing.value && !searchPageOpen.value),
      text,
      panel: createPanel(barAutocomplete),
      textAssist: barAutocomplete,
      maxLineCount: BAR_MAX_LINE_COUNT,
      getTextSpans: scanSearchBoxTextSpans,
      fieldStartChild,
      fieldEndChild,
      onOverflowChange,
      search
    }),
    textAssist: barAutocomplete,
    sizeObserver,
    getTextSpans: scanSearchBoxTextSpans,
    startTyping: () => {
      text.value = searchQuery;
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
    search
  });
}
