import { Child, h } from "@/core/ui/h/h";
import { DEFAULT_SNIPPET_SUGGESTER_CONFIGURATION, SnippetSuggester } from "@/core/features/autocomplete/snippet_suggester";
import { DEFAULT_TAG_SUGGESTER_CONFIGURATION, TagSuggester } from "@/core/features/autocomplete/tag_suggester";
import { Readable, Signal, computed } from "@/core/utils/reactive/signal";
import { Autocomplete } from "@/core/features/autocomplete/autocomplete";
import { FavoritesService } from "@/core/features/favorites/favorites_service";
import { HELP_LINKS } from "@/core/app/help_links";
import { MetatagSuggester } from "@/core/features/autocomplete/metatag_suggester";
import { Navigator } from "@/core/boundary/ports/navigator/navigator";
import { SnippetLibrary } from "@/core/features/snippets/snippet_library";
import { SuggestionList } from "@/core/ui/components/suggestion_list/suggestion_list";
import { TagCategoryResolver } from "@/core/features/tag_categories/tag_category_resolver";
import { TextAssist } from "@/core/ui/components/text_assist/text_assist";

export interface FavoritesAutocompleteDependencies {
  favoritesService: Pick<FavoritesService, "getTagsStartingWith" | "countFavoritesWithTag">;
  snippetLibrary: Pick<SnippetLibrary, "snippets" | "recordUse">;
  tagCategoryResolver: Pick<TagCategoryResolver, "resolveCommon">;
  navigator: Pick<Navigator, "open">;
}

export interface FavoritesAutocomplete {
  readonly textAssist: TextAssist;
  readonly activeDescendantElement: Readable<HTMLElement | null>;
  readonly popupChild: Child;
}

export function createFavoritesAutocomplete(dependencies: FavoritesAutocompleteDependencies): FavoritesAutocomplete {
  const { favoritesService, snippetLibrary, tagCategoryResolver, navigator } = dependencies;
  const autocomplete = new Autocomplete({
    suggesters: [
      new SnippetSuggester(DEFAULT_SNIPPET_SUGGESTER_CONFIGURATION, { snippetLibrary }),
      new MetatagSuggester(),
      new TagSuggester(DEFAULT_TAG_SUGGESTER_CONFIGURATION, {
        getTagsStartingWith: favoritesService.getTagsStartingWith,
        countFavoritesWithTag: favoritesService.countFavoritesWithTag,
        tagCategoryResolver
      })
    ]
  });
  const activeDescendantElement = new Signal<HTMLElement | null>(null);
  return {
    textAssist: autocomplete,
    activeDescendantElement,
    popupChild: h("div", { hidden: computed(() => autocomplete.suggestions.value.length === 0) }, h(SuggestionList, {
      suggestions: autocomplete.suggestions,
      highlightedIndex: autocomplete.highlightedIndex,
      footerLink: { label: HELP_LINKS.searchSyntax.label, onChoose: () => navigator.open(HELP_LINKS.searchSyntax.url) },
      onAccept: autocomplete.accept,
      onActiveDescendantChange: currentActiveDescendantElement => {
        activeDescendantElement.value = currentActiveDescendantElement;
      }
    }))
  };
}
