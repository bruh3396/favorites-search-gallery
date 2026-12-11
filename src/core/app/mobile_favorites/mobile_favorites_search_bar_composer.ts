import { Autocomplete, DEFAULT_AUTOCOMPLETE_CONFIGURATION } from "@/core/features/autocomplete/autocomplete";
import { DEFAULT_TAG_SUGGESTER_CONFIGURATION, TagSuggester } from "@/core/features/autocomplete/tag_suggester";
import { Signal, computed } from "@/core/utils/reactive/signal";
import { BackStack } from "@/core/ui/back_stack/back_stack";
import { FavoritesService } from "@/core/features/favorites/favorites_service";
import { FavoritesWorkspace } from "@/core/app/favorites/workspace/favorites_workspace";
import { MetatagSuggester } from "@/core/features/autocomplete/metatag_suggester";
import { MobileFavoritesSearchBar } from "@/core/app/mobile_favorites/mobile_favorites_search_bar";
import { RecentSearchList } from "@/core/ui/components/recent_search_list/recent_search_list";
import { SearchHistory } from "@/core/utils/collection/search_history";
import { SizeObserver } from "@/core/boundary/ports/size_observer/size_observer";
import { SuggestionList } from "@/core/ui/components/suggestion_list/suggestion_list";
import { TagCategory } from "@/core/domain/tag/tag_category";
import { TagCategoryLibrary } from "@/core/features/tag_categories/tag_category_library";
import { h } from "@/core/ui/h/h";
import { scanSearchBoxTextSpans } from "@/core/app/search_box_text_span_scanner";

const RECENT_SEARCH_COUNT = 8;

export interface MobileFavoritesSearchBarDependencies {
  favoritesWorkspace: Pick<FavoritesWorkspace, "activeFavoritesSearch">;
  favoritesService: Pick<FavoritesService, "getTagsStartingWith" | "countFavoritesWithTag">;
  tagCategoryLibrary: Pick<TagCategoryLibrary, "get">;
  searchHistory: Pick<SearchHistory, "submittedQueries" | "record">;
  backStack: Pick<BackStack, "push" | "back">;
  sizeObserver: SizeObserver;
}

export function composeMobileFavoritesSearchBar(dependencies: MobileFavoritesSearchBarDependencies): HTMLElement {
  const { favoritesWorkspace, favoritesService, tagCategoryLibrary, searchHistory, backStack, sizeObserver } = dependencies;
  const typing = new Signal(false);
  const text = new Signal("");
  const autocomplete = new Autocomplete(DEFAULT_AUTOCOMPLETE_CONFIGURATION, {
    suggesters: [
      new MetatagSuggester(),
      new TagSuggester(DEFAULT_TAG_SUGGESTER_CONFIGURATION, {
        getTagsStartingWith: favoritesService.getTagsStartingWith,
        countPostsWithTag: favoritesService.countFavoritesWithTag,
        getTagCategory: (tagName): TagCategory | undefined => tagCategoryLibrary.get(tagName)
      })
    ]
  });
  const textEmpty = computed(() => text.value.trim() === "");
  const recentQueries = computed(() => searchHistory.submittedQueries.value.slice(0, RECENT_SEARCH_COUNT));
  const search = (query: string): void => {
    favoritesWorkspace.activeFavoritesSearch.peek().submit(query);
    searchHistory.record(query);
    backStack.back();
  };
  return h(MobileFavoritesSearchBar, {
    query: computed(() => favoritesWorkspace.activeFavoritesSearch.value.query.value),
    text,
    typing,
    textEmpty,
    panel: h("div", {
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
      h("div", { hidden: textEmpty }, h(SuggestionList, {
        suggestions: autocomplete.suggestions,
        highlightedIndex: autocomplete.highlightedIndex,
        size: "large",
        onAccept: autocomplete.accept
      }))
    ]),
    textAssist: autocomplete,
    sizeObserver,
    getTextSpans: scanSearchBoxTextSpans,
    startTyping: () => {
      text.value = favoritesWorkspace.activeFavoritesSearch.peek().query.peek();
      typing.value = true;
      backStack.push(() => {
        typing.value = false;
        autocomplete.close();
      });
    },
    stopTyping: () => backStack.back(),
    search
  });
}
